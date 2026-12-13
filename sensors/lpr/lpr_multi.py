"""Multicamera: captura independente, ultimo frame, OCR compartilhado e HTTP separado."""
from collections import deque
from dataclasses import dataclass, field
import json
from pathlib import Path
import threading
import time
import sys

from lpr_camera import (best_plate, describe, heartbeat, load_ocr, load_regions,
                        post_lpr, read_texts)

FRESH_SECONDS = 2.0
# Captura continua recente (<2 s), mas a inferencia CPU pode durar mais que isso.
# Resultado antigo, camera desconectada e geracao anterior continuam bloqueados.
OCR_RESULT_SECONDS = 8.0


def load_cameras(path):
    path = Path(path)
    data = json.loads(path.read_text(encoding='utf-8-sig'))
    if not isinstance(data, dict) or not isinstance(data.get('cameras'), list) or not data['cameras']:
        raise ValueError('O JSON precisa conter uma lista cameras nao vazia.')
    sources, points, result = set(), set(), []
    for item in data['cameras']:
        if not isinstance(item, dict):
            raise ValueError('Cada camera deve ser um objeto.')
        source = item.get('camera')
        if isinstance(source, bool) or not isinstance(source, int) or source < 0:
            raise ValueError('camera deve ser um indice USB inteiro >= 0.')
        if source in sources:
            raise ValueError(f'Camera {source} repetida: abra cada dispositivo uma unica vez.')
        sources.add(source)
        if 'regions' in item:
            if 'local' in item:
                raise ValueError('Use local OU regions por camera.')
            regions = load_regions(path.parent / item['regions'])
        else:
            local = item.get('local', '')
            import re
            if not isinstance(local, str) or (local != 'entrada' and not re.fullmatch(r'[ABC]-(0[1-9]|1[0-2])', local)):
                raise ValueError('Cada camera precisa de local valido: entrada, A-01, A-02...')
            regions = [dict(local=local, x=0, y=0, width=1, height=1)]
        for region in regions:
            if region['local'] in points:
                raise ValueError('Ponto repetido entre cameras: ' + region['local'])
            points.add(region['local'])
        result.append(dict(camera=source, regions=regions))
    return result


@dataclass
class CameraState:
    spec: dict
    lock: object = field(default_factory=threading.Lock)
    frame: object = None
    seq: int = 0
    generation: int = 0
    captured: float = 0
    fps: float = 0
    error: str = 'Aguardando captura'
    labels: dict = field(default_factory=dict)
    diagnostics: dict = field(default_factory=dict)

    def snapshot(self):
        with self.lock:
            return self.frame, self.seq, self.generation, self.captured

    def online(self):
        frame, _, _, captured = self.snapshot()
        return frame is not None and time.monotonic() - captured <= FRESH_SECONDS


def open_camera(cv2, index, width=1280, height=720, fps=30):
    cap = cv2.VideoCapture(index, cv2.CAP_DSHOW) if sys.platform.startswith('win') else cv2.VideoCapture(index)
    if cap.isOpened():
        if sys.platform.startswith('win'):
            cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*'MJPG'))
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
        cap.set(cv2.CAP_PROP_FPS, fps)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    return cap


def capture(cv2, state, stop, opener=open_camera):
    """Uma thread por dispositivo; nunca acumula frames nem espera OCR/HTTP."""
    while not stop.is_set():
        cap = None
        try:
            cap = opener(cv2, state.spec['camera'])
            if not cap.isOpened():
                raise RuntimeError('Nao foi possivel abrir; confira USB e outros leitores')
            print(f'[CAM {state.spec["camera"]}] Captura aberta.', flush=True)
            with state.lock:
                state.generation += 1
                state.labels.clear()
            start, count, failures = time.monotonic(), 0, 0
            while not stop.is_set():
                ok, frame = cap.read()
                if not ok:
                    failures += 1
                    if failures >= 10:
                        raise RuntimeError('Sem captura; tentando reconectar')
                    stop.wait(0.05)
                    continue
                failures = 0
                now = time.monotonic()
                count += 1
                with state.lock:
                    state.frame, state.captured = frame, now
                    state.seq += 1
                    state.error = ''
                    if now - start >= 1:
                        state.fps = count / (now - start)
                        count, start = 0, now
        except Exception as exc:
            with state.lock:
                state.frame = None
                state.labels.clear()
                state.fps = 0
                state.error = str(exc)
            print(f'[CAM {state.spec["camera"]}] {exc}', flush=True)
        finally:
            if cap is not None:
                cap.release()
        stop.wait(3)


class Publisher:
    """No maximo uma placa pendente por ponto; HTTP lento nao bloqueia o OCR."""
    def __init__(self, args, states, stop):
        self.args, self.states, self.stop = args, states, stop
        self.lock = threading.Lock()
        self.pending, self.sent = {}, {}
        self.inflight = None

    def submit(self, local, plate, state, generation, captured):
        with self.lock:
            if self.inflight == (local, plate):
                return
            if time.monotonic() - self.sent.get((local, plate), float('-inf')) < self.args.cooldown:
                return
            self.pending[local] = (plate, state, generation, captured)

    def run(self):
        next_heartbeat = 0
        while not self.stop.is_set():
            with self.lock:
                local = next(iter(self.pending), None)
                task = self.pending.pop(local) if local is not None else None
                self.inflight = (local, task[0]) if task else None
            if task:
                plate, state, generation, captured = task
                _, _, current_generation, _ = state.snapshot()
                if state.online() and generation == current_generation and time.monotonic() - captured <= OCR_RESULT_SECONDS:
                    try:
                        response = post_lpr(self.args.api, plate, local)
                        if 'erro' not in response:
                            with self.lock:
                                self.sent[(local, plate)] = time.monotonic()
                        print('[LPR]', local, plate, describe(response, local), flush=True)
                    except (OSError, ValueError) as exc:
                        print('[LPR] Falha no envio:', local, exc, flush=True)
                with self.lock:
                    self.inflight = None
            if time.monotonic() >= next_heartbeat:
                for state in self.states:
                    for region in state.spec['regions']:
                        if self.stop.is_set():
                            return
                        try:
                            heartbeat(self.args.api, region['local'], state.online(), state.error)
                        except (OSError, ValueError) as exc:
                            print('[LPR] Heartbeat:', region['local'], exc, flush=True)
                next_heartbeat = time.monotonic() + 10
            self.stop.wait(0.02)


def recognize(args, states, stop, publisher, status, reader_factory=load_ocr,
              read=read_texts, cv2=None):
    """Alterna pontos, com um modelo e confirmacao independente para cada ponto."""
    try:
        import torch
        torch.set_num_threads(args.ocr_threads)
        reader = reader_factory()
        status['message'] = 'OCR pronto'
        tasks = [(state, region) for state in states for region in state.spec['regions']]
        history = {r['local']: deque(maxlen=args.confirm) for _, r in tasks}
        processed, due, previous = {}, {}, {}
        while not stop.is_set():
            worked = False
            for state, region in tasks:
                if stop.is_set():
                    return
                local = region['local']
                frame, seq, generation, captured = state.snapshot()
                now = time.monotonic()
                if frame is None or now - captured > FRESH_SECONDS:
                    history[local].clear()
                    with state.lock:
                        state.labels.pop(local, None)
                    continue
                if processed.get(local) == (generation, seq) or now < due.get(local, 0):
                    continue
                if previous.get(local, (generation, now))[0] != generation:
                    history[local].clear()
                worked = True
                processed[local] = generation, seq
                previous[local] = generation, now
                due[local] = now + args.interval
                height, width = frame.shape[:2]
                x, y = int(region['x'] * width), int(region['y'] * height)
                right = min(width, int((region['x'] + region['width']) * width))
                bottom = min(height, int((region['y'] + region['height']) * height))
                crop = frame[y:bottom, x:right]
                if not crop.size:
                    history[local].clear()
                    continue
                ocr_started = time.monotonic()
                texts, _ = read(reader, cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), args.min_conf)
                elapsed = time.monotonic() - ocr_started
                plate = best_plate(texts)
                if stop.is_set():
                    return
                discarded = not state.online() or state.snapshot()[2] != generation or time.monotonic() - captured > OCR_RESULT_SECONDS
                raw = getattr(reader, 'last_ocr_results', [(t, None) for t in texts])
                message = f'OCR {elapsed:.1f}s | ' + ('leitura descartada (antiga/desconectada)' if discarded else ('candidata: ' + plate if plate else 'sem placa valida'))
                with state.lock:
                    state.diagnostics[local] = message
                if getattr(args, 'debug_ocr', False):
                    print(f'[OCR {local}] {elapsed:.2f}s | textos/confianca={raw!r} | candidata={plate or "-"} | descartada={discarded}', flush=True)
                diagnostic_dir = getattr(args, 'diagnostic_dir', None)
                if diagnostic_dir:
                    folder = Path(diagnostic_dir)
                    folder.mkdir(parents=True, exist_ok=True)
                    cv2.imwrite(str(folder / (local + '-ultimo.png')), crop)
                    data = dict(local=local, segundos=elapsed, textos=raw, candidata=plate,
                                descartada=discarded, confiancaMinima=args.min_conf, atualizadoEm=time.time())
                    destination = folder / (local + '-ocr.json')
                    temporary = destination.with_suffix('.tmp')
                    temporary.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
                    temporary.replace(destination)
                if discarded:
                    history[local].clear()
                    continue
                history[local].append(plate)
                with state.lock:
                    state.labels[local] = plate or '-'
                if plate and len(history[local]) == args.confirm and all(p == plate for p in history[local]):
                    publisher.submit(local, plate, state, generation, captured)
            if not worked:
                stop.wait(0.01)
    except Exception as exc:
        status['message'] = 'OCR falhou; veja o terminal'
        status['error'] = exc
        print('[LPR] Falha OCR:', exc, flush=True)
    except SystemExit as exc:
        status['message'] = 'OCR indisponivel; veja o terminal'
        status['error'] = exc
        print('[LPR] Falha ao carregar OCR:', exc, flush=True)


def run_multi(args, specs):
    import cv2
    import numpy as np
    if args.confirm < 1 or args.interval <= 0 or not 0 <= args.min_conf <= 1 or args.cooldown < 0:
        raise ValueError('Parametros de OCR invalidos.')
    stop = threading.Event()
    states = [CameraState(spec) for spec in specs]
    publisher = Publisher(args, states, stop)
    status = {'message': 'Somente video' if args.preview_only else 'Carregando OCR...'}
    opener = lambda cv, index: open_camera(cv, index, args.width, args.height, args.fps)
    threads = [threading.Thread(target=capture, args=(cv2, state, stop), kwargs={'opener': opener}, daemon=True,
                                name=f'Captura-{state.spec["camera"]}') for state in states]
    if not args.preview_only:
        threads += [threading.Thread(target=publisher.run, daemon=True, name='LPR-HTTP'),
                    threading.Thread(target=recognize, args=(args, states, stop, publisher, status),
                                     kwargs={'cv2': cv2}, daemon=True, name='LPR-OCR')]
    windows = [f'Smart Parking - Camera {s.spec["camera"]} - ' + ', '.join(r['local'] for r in s.spec['regions']) for s in states]
    start, displayed = time.monotonic(), {}
    try:
        for thread in threads:
            thread.start()
        print('[LPR] Multicamera iniciado; ESC em qualquer imagem encerra todas.', flush=True)
        print(f'[LPR] Captura solicitada: MJPEG / {args.width}x{args.height} / {args.fps} FPS por camera; confira FPS real nas janelas.', flush=True)
        if args.show:
            for index, window in enumerate(windows):
                cv2.namedWindow(window, cv2.WINDOW_NORMAL)
                cv2.resizeWindow(window, 640, 400)
                cv2.moveWindow(window, (index % 2) * 660, (index // 2) * 440)
        while not stop.is_set():
            if args.duration and time.monotonic() - start >= args.duration:
                break
            if args.show:
                for state, window in zip(states, windows):
                    frame, seq, generation, captured = state.snapshot()
                    online = frame is not None and time.monotonic() - captured <= FRESH_SECONDS
                    # Sem ler dispositivo no loop de UI e sem alterar o frame usado pelo OCR.
                    if online and displayed.get(window) == (generation, seq):
                        continue
                    preview = frame.copy() if online else np.zeros((360, 640, 3), dtype=np.uint8)
                    height, width = preview.shape[:2]
                    with state.lock:
                        labels, fps, error = state.labels.copy(), state.fps, state.error
                        diagnostics = state.diagnostics.copy()
                    if online:
                        for r in state.spec['regions']:
                            a = int(r['x'] * width), int(r['y'] * height)
                            b = int((r['x'] + r['width']) * width), int((r['y'] + r['height']) * height)
                            cv2.rectangle(preview, a, b, (0, 255, 170), 2)
                            cv2.putText(preview, r['local'] + ' ' + labels.get(r['local'], '-'),
                                        (a[0] + 8, a[1] + 30), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 255, 170), 2)
                            cv2.putText(preview, diagnostics.get(r['local'], 'Aguardando leitura OCR'),
                                        (a[0] + 8, a[1] + 52), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 255, 170), 1)
                        displayed[window] = generation, seq
                    else:
                        cv2.putText(preview, error or 'Sem captura recente; aguardando camera', (10, 60),
                                    cv2.FONT_HERSHEY_SIMPLEX, .5, (0, 100, 255), 1)
                    cv2.putText(preview, f'FPS captura: {fps if online else 0:.1f} | {status["message"]}',
                                (10, height - 15), cv2.FONT_HERSHEY_SIMPLEX, .5, (0, 255, 170), 1)
                    cv2.imshow(window, preview)
                if cv2.waitKey(1) & 0xff == 27:
                    break
                if any(cv2.getWindowProperty(w, cv2.WND_PROP_VISIBLE) < 1 for w in windows):
                    break
            stop.wait(0.005)
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        if args.show:
            cv2.destroyAllWindows()
        for thread in threads:
            thread.join(timeout=6)
        if not args.preview_only:
            for state in states:
                for region in state.spec['regions']:
                    try:
                        heartbeat(args.api, region['local'], False, 'Leitor encerrado')
                    except (OSError, ValueError):
                        pass
        for state in states:
            print(f'[CAM {state.spec["camera"]}] FPS final de captura: {state.fps:.1f}', flush=True)
        print('[LPR] Multicamera encerrado.', flush=True)
    if status.get('error'):
        raise RuntimeError('Falha OCR; as imagens continuaram disponiveis para diagnostico.') from status['error']
