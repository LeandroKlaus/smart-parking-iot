#!/usr/bin/env python3
"""
Smart Parking - Leitor de placas por webcam.
Versao otimizada para captura fluida de video.

Recursos:
- Captura em 720p com solicitacao de 30 FPS.
- Formato MJPEG no Windows.
- OCR em thread independente.
- Processamento do frame mais recente.
- Suporte a multiplas regioes.
- Confirmacao de placas.
- Comunicacao com o backend.
- Indicador de FPS em tempo real.
"""

import argparse
import os
import threading
from pathlib import Path
import json
import re
import sys
import time
import urllib.error
import urllib.request
from collections import deque


MERCOSUL = re.compile(r'^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$')

TO_LETTER = {
    '0': 'O',
    '1': 'I',
    '2': 'Z',
    '4': 'A',
    '5': 'S',
    '6': 'G',
    '7': 'T',
    '8': 'B'
}

TO_DIGIT = {
    'O': '0',
    'Q': '0',
    'D': '0',
    'I': '1',
    'L': '1',
    'Z': '2',
    'A': '4',
    'S': '5',
    'G': '6',
    'T': '7',
    'B': '8'
}

STOPWORDS = {
    'BRASIL',
    'BR',
    'MERCOSUL',
    'MERCOSUR'
}


# ==========================================================
# NORMALIZACAO DAS PLACAS
# ==========================================================

def normalize(text: str, max_fix: int = 1):

    t = re.sub(r'[^A-Z0-9]', '', (text or '').upper())

    if len(t) != 7:
        return None

    c = list(t)
    fixes = 0

    for i in (0, 1, 2):
        if c[i] in TO_LETTER:
            c[i] = TO_LETTER[c[i]]
            fixes += 1

    for i in (3, 5, 6):
        if c[i] in TO_DIGIT:
            c[i] = TO_DIGIT[c[i]]
            fixes += 1

    if fixes > max_fix:
        return None

    p = ''.join(c)

    return p if MERCOSUL.match(p) else None


def candidates(texts):

    toks = [
        re.sub(r'[^A-Z0-9]', '', t.upper())
        for t in texts
    ]

    toks = [
        t for t in toks
        if t and t not in STOPWORDS
    ]

    out = []

    for i in range(len(toks)):

        for j in range(i + 1, min(i + 3, len(toks)) + 1):

            n = normalize(
                ''.join(toks[i:j]),
                max_fix=1
            )

            if n:
                out.append(n)

    if out:
        return out

    flat = ''.join(toks)

    for i in range(0, max(0, len(flat) - 6)):

        n = normalize(
            flat[i:i + 7],
            max_fix=0
        )

        if n:
            out.append(n)

    return out


def best_plate(texts):

    c = candidates(texts)

    return max(set(c), key=c.count) if c else None


# ==========================================================
# COMUNICACAO COM O BACKEND
# ==========================================================

def post_lpr(api: str, placa: str, local: str):

    req = urllib.request.Request(
        api.rstrip('/') + '/api/lpr',

        data=json.dumps({
            'placa': placa,
            'local': local
        }).encode(),

        method='POST',

        headers={
            'Content-Type': 'application/json',
            'x-hardware-key': os.environ.get(
                'HARDWARE_API_KEY',
                ''
            )
        }
    )

    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read().decode())


def describe(resp, local):

    if 'erro' in resp:
        return f'Backend respondeu erro: {resp["erro"]}'

    if local.lower() == 'entrada':

        return (
            f'Ticket {resp.get("ticket")} emitido - '
            f'vaga {resp.get("vaga")} '
            f'(setor {resp.get("setor")})'
        )

    return (
        f'Placa registrada na vaga {local} '
        f'({resp.get("aplicado")})'
    )


def heartbeat(api, local, online, error=''):

    request = urllib.request.Request(
        api.rstrip('/') + '/api/hardware/camera',

        data=json.dumps({
            'local': local,
            'online': online,
            'error': error
        }).encode(),

        headers={
            'Content-Type': 'application/json',
            'x-hardware-key': os.environ.get(
                'HARDWARE_API_KEY',
                ''
            )
        },

        method='POST'
    )

    with urllib.request.urlopen(request, timeout=5) as response:

        return json.loads(response.read().decode())


# ==========================================================
# CONFIGURACAO DO OCR
# ==========================================================

def load_ocr():

    try:
        import easyocr

    except ImportError:

        sys.exit(
            'EasyOCR nao instalado. '
            'Execute: pip install -r requirements.txt'
        )

    print(
        '[LPR] Carregando modelo de OCR...',
        flush=True
    )

    return easyocr.Reader(
        ['en'],
        gpu=False,
        verbose=False
    )


def read_texts(reader, frame_gray, min_conf):

    results = reader.readtext(
        frame_gray,
        allowlist='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
        detail=1,
        paragraph=False
    )

    # Diagnostico independente do filtro; nao altera a confianca exigida.
    reader.last_ocr_results = [(r[1], float(r[2])) for r in results]

    texts = [
        r[1] for r in results
        if r[2] >= min_conf
    ]

    boxes = [
        (r[0], r[1]) for r in results
        if r[2] >= min_conf
    ]

    return texts, boxes


# ==========================================================
# CONFIGURACAO DAS REGIOES
# ==========================================================

def load_regions(path):

    data = json.loads(
        Path(path).read_text(encoding='utf-8-sig')
    )

    if not isinstance(data, dict) or not isinstance(
        data.get('regions'), list
    ):
        raise ValueError(
            'Formato esperado: objeto com lista regions.'
        )

    regions = data.get('regions', [])

    if not regions:
        raise ValueError(
            'O arquivo precisa conter pelo menos uma regiao.'
        )

    seen = set()

    for r in regions:

        if not isinstance(r, dict):
            raise ValueError(
                'Cada regiao deve ser um objeto.'
            )

        local = r.get('local', '')

        if local != 'entrada' and not re.fullmatch(
            r'[ABC]-(0[1-9]|1[0-2])',
            local
        ):
            raise ValueError(
                'Ponto de camera invalido: ' + local
            )

        if local in seen:
            raise ValueError(
                'Ponto de camera repetido: ' + local
            )

        seen.add(local)

        x, y, width, height = [
            r[k] for k in (
                'x',
                'y',
                'width',
                'height'
            )
        ]

        if not all(
            isinstance(v, (float, int))
            and not isinstance(v, bool)
            for v in (x, y, width, height)
        ):
            raise ValueError(
                'Coordenadas devem ser numeros normalizados.'
            )

        if not (
            0 <= x < 1
            and 0 <= y < 1
            and width > 0
            and height > 0
            and x + width <= 1.000001
            and y + height <= 1.000001
        ):
            raise ValueError(
                'Regiao fora da imagem: ' + local
            )

    for i, a in enumerate(regions):

        for b in regions[i + 1:]:

            overlap_x = max(
                a['x'], b['x']
            ) < min(
                a['x'] + a['width'],
                b['x'] + b['width']
            )

            overlap_y = max(
                a['y'], b['y']
            ) < min(
                a['y'] + a['height'],
                b['y'] + b['height']
            )

            if overlap_x and overlap_y:

                raise ValueError(
                    'Regioes sobrepostas podem atribuir '
                    'uma placa ao ponto errado.'
                )

    return regions


# ==========================================================
# PROGRAMA PRINCIPAL
# ==========================================================

def main():

    ap = argparse.ArgumentParser(
        description='Smart Parking - Leitor fisico de placas'
    )

    ap.add_argument(
        '--api',
        default='http://localhost:3000'
    )

    ap.add_argument('--local', default='A-02')
    ap.add_argument('--camera', type=int, default=0)
    ap.add_argument('--cameras', metavar='JSON', help='Configuracao de varias cameras independentes')
    ap.add_argument('--preview-only', action='store_true', help='Multicamera: apenas video, sem OCR ou envio')
    ap.add_argument('--duration', type=float, default=0, help='Multicamera: encerrar apos N segundos; 0 sem limite')
    ap.add_argument('--ocr-threads', type=int, default=2, help='Multicamera: limite de threads CPU do modelo')
    ap.add_argument('--width', type=int, default=640, help='Multicamera: largura solicitada')
    ap.add_argument('--height', type=int, default=480, help='Multicamera: altura solicitada')
    ap.add_argument('--fps', type=int, default=30, help='Multicamera: FPS solicitado por camera')
    ap.add_argument('--image')
    ap.add_argument('--send', action='store_true')
    ap.add_argument('--show', action='store_true')
    ap.add_argument('--interval', type=float, default=0.7)
    ap.add_argument('--confirm', type=int, default=2)
    ap.add_argument('--cooldown', type=float, default=20)
    ap.add_argument('--min-conf', type=float, default=0.3)
    ap.add_argument('--debug-ocr', action='store_true', help='Multicamera: mostrar textos, confianca, tempo e confirmacao')
    ap.add_argument('--diagnostic-dir', help='Multicamera: sobrescrever ultima imagem e diagnostico local, sem historico')
    ap.add_argument('--regions')
    ap.add_argument('--configure-regions', metavar='ARQUIVO')

    ap.add_argument(
        '--points',
        default='entrada,A-01,A-02,A-03'
    )

    args = ap.parse_args()

    if args.cameras:
        if args.image or args.regions or args.configure_regions or args.send:
            ap.error('--cameras nao combina com --image, --regions, --configure-regions ou --send; configure as regioes no JSON.')
        if args.duration < 0 or min(args.ocr_threads, args.width, args.height, args.fps) < 1:
            ap.error('--duration deve ser >= 0; threads, largura, altura e FPS devem ser >= 1.')
        from lpr_multi import load_cameras, run_multi
        try:
            cameras = load_cameras(args.cameras)
        except (ValueError, OSError, KeyError, TypeError) as exc:
            ap.error(str(exc))
        run_multi(args, cameras)
        return
    if args.preview_only or args.duration:
        ap.error('--preview-only e --duration requerem --cameras.')

    if args.local != 'entrada' and not re.fullmatch(
        r'[ABC]-(0[1-9]|1[0-2])',
        args.local
    ):
        ap.error('--local deve ser entrada ou uma vaga valida.')

    if (
        args.confirm < 1
        or args.interval <= 0
        or not 0 <= args.min_conf <= 1
        or args.cooldown < 0
    ):
        ap.error('Parametros de OCR invalidos.')

    try:
        import cv2

    except ImportError:

        sys.exit(
            'Instale as dependencias: '
            'pip install -r requirements.txt'
        )

    regions = (
        load_regions(args.regions)
        if args.regions
        else [{
            'local': args.local,
            'x': 0,
            'y': 0,
            'width': 1,
            'height': 1
        }]
    )

    # ======================================================
    # MODO DE TESTE POR IMAGEM
    # ======================================================

    if args.image:

        if args.regions:
            ap.error(
                '--image usa um ponto fixo; '
                'nao combinar com --regions.'
            )

        image = cv2.imread(args.image)

        if image is None:
            sys.exit('Nao foi possivel abrir a imagem.')

        reader = load_ocr()

        gray = cv2.cvtColor(
            image,
            cv2.COLOR_BGR2GRAY
        )

        texts, _ = read_texts(
            reader,
            gray,
            args.min_conf
        )

        plate = best_plate(texts)

        print('[LPR] Placa:', plate or 'nenhuma')

        if plate and args.send:

            print(
                describe(
                    post_lpr(args.api, plate, args.local),
                    args.local
                )
            )

        return

    # ======================================================
    # ABERTURA OTIMIZADA DA WEBCAM
    # ======================================================

    print('[LPR] Abrindo camera:', args.camera)

    if sys.platform.startswith('win'):

        cap = cv2.VideoCapture(
            args.camera,
            cv2.CAP_DSHOW
        )

    else:

        cap = cv2.VideoCapture(args.camera)

    if not cap.isOpened():

        sys.exit(
            'Nao foi possivel abrir a webcam. '
            'Verifique o indice e as permissoes.'
        )

    # MJPEG reduz a largura de banda USB quando suportado.

    if sys.platform.startswith('win'):

        cap.set(
            cv2.CAP_PROP_FOURCC,
            cv2.VideoWriter_fourcc(*'MJPG')
        )

    # Resolucao da camera.

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

    # Solicita 30 FPS.

    cap.set(cv2.CAP_PROP_FPS, 30)

    # Solicita buffer minimo para reduzir atraso.

    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

    print(
        f'[LPR] Resolucao: '
        f'{cap.get(cv2.CAP_PROP_FRAME_WIDTH):.0f}x'
        f'{cap.get(cv2.CAP_PROP_FRAME_HEIGHT):.0f}'
    )

    print(
        f'[LPR] FPS informado pela camera: '
        f'{cap.get(cv2.CAP_PROP_FPS):.1f}'
    )

    # ======================================================
    # CONFIGURACAO VISUAL DAS REGIOES
    # ======================================================

    if args.configure_regions:

        ok, frame = cap.read()

        if not ok:

            cap.release()

            sys.exit(
                'Falha ao capturar imagem '
                'para configurar regioes.'
            )

        height, width = frame.shape[:2]

        selected = []

        try:

            for point in args.points.split(','):

                print(
                    'Selecione o ponto',
                    point,
                    'e pressione ENTER.'
                )

                x, y, rw, rh = cv2.selectROI(
                    point,
                    frame,
                    showCrosshair=True
                )

                cv2.destroyWindow(point)

                if rw and rh:

                    selected.append({
                        'local': point.strip(),
                        'x': x / width,
                        'y': y / height,
                        'width': rw / width,
                        'height': rh / height
                    })

            destination = Path(
                args.configure_regions
            )

            destination.write_text(
                json.dumps(
                    {'regions': selected},
                    indent=2
                ),
                encoding='utf8'
            )

            load_regions(destination)

            print(
                '[LPR] Configuracao salva:',
                destination
            )

        finally:

            cap.release()
            cv2.destroyAllWindows()

        return

    # ======================================================
    # INICIALIZACAO DO OCR
    # ======================================================

    try:

        reader = load_ocr()

    except BaseException:

        cap.release()
        raise

    recent = {
        r['local']: deque(maxlen=args.confirm)
        for r in regions
    }

    sent = {}
    labels = {}

    camera_state = {
        'last_frame': 0.0,
        'frame': None,
        'seq': 0
    }

    lock = threading.Lock()

    stop = threading.Event()

    ocr_error = []

    # ======================================================
    # THREAD INDEPENDENTE DE RECONHECIMENTO OCR
    # ======================================================

    def recognize():

        last_seq = -1

        while not stop.is_set():

            # Obtem somente o frame mais recente.
            # Nao cria uma fila de imagens antigas.

            with lock:

                frame = camera_state['frame']
                seq = camera_state['seq']
                captured = camera_state['last_frame']

            if (
                frame is None
                or seq == last_seq
                or time.monotonic() - captured > 2
            ):

                stop.wait(0.02)
                continue

            last_seq = seq

            started = time.monotonic()

            try:

                height, width = frame.shape[:2]

                for r in regions:

                    if stop.is_set():
                        return

                    local = r['local']

                    x = int(r['x'] * width)
                    y = int(r['y'] * height)

                    right = min(
                        width,
                        int(
                            (r['x'] + r['width']) * width
                        )
                    )

                    bottom = min(
                        height,
                        int(
                            (r['y'] + r['height']) * height
                        )
                    )

                    crop = frame[y:bottom, x:right]

                    if not crop.size:

                        recent[local].clear()
                        continue

                    gray = cv2.cvtColor(
                        crop,
                        cv2.COLOR_BGR2GRAY
                    )

                    texts, _ = read_texts(
                        reader,
                        gray,
                        args.min_conf
                    )

                    plate = best_plate(texts)

                    if stop.is_set():
                        return

                    recent[local].append(plate)

                    with lock:
                        labels[local] = plate or '-'

                    stamp = time.monotonic()

                    confirmed = (
                        plate
                        and len(recent[local]) == args.confirm
                        and all(
                            p == plate
                            for p in recent[local]
                        )
                    )

                    cooldown_ok = (
                        stamp - sent.get(
                            (local, plate),
                            -args.cooldown - 1
                        ) >= args.cooldown
                    )

                    if confirmed and cooldown_ok:

                        try:

                            response = post_lpr(
                                args.api,
                                plate,
                                local
                            )

                            if 'erro' not in response:

                                sent[(local, plate)] = stamp

                            print(
                                '[LPR]',
                                local,
                                plate,
                                describe(response, local),
                                flush=True
                            )

                        except (OSError, ValueError) as e:

                            print(
                                '[LPR] Falha no envio:',
                                e,
                                flush=True
                            )

            except Exception as e:

                ocr_error.append(e)

                stop.set()

                return

            # Limita a frequencia do OCR sem afetar o video.

            elapsed = time.monotonic() - started

            stop.wait(
                max(0, args.interval - elapsed)
            )

    # ======================================================
    # THREAD DE MONITORAMENTO DA CAMERA
    # ======================================================

    def announce():

        while not stop.is_set():

            online = (
                time.monotonic()
                - camera_state['last_frame']
                < 30
            )

            for r in regions:

                if stop.is_set():
                    return

                try:

                    heartbeat(
                        args.api,
                        r['local'],
                        online,
                        '' if online
                        else 'Sem captura recente da webcam'
                    )

                except (OSError, ValueError) as e:

                    print(
                        '[LPR] Falha de comunicacao:',
                        e
                    )

            stop.wait(10)

    # ======================================================
    # INICIALIZACAO DAS THREADS
    # ======================================================

    worker = threading.Thread(
        target=announce,
        daemon=True,
        name='LPR-Heartbeat'
    )

    ocr_worker = threading.Thread(
        target=recognize,
        daemon=True,
        name='LPR-OCR'
    )

    worker.start()
    ocr_worker.start()

    print(
        '[LPR] Pontos:',
        ', '.join(r['local'] for r in regions)
    )

    print('[LPR] Backend:', args.api)

    print('[LPR] Leitor iniciado.')
    print('[LPR] Pressione ESC para sair.')

    # ======================================================
    # CONTADOR DE FPS
    # ======================================================

    fps = 0.0
    count = 0
    fps_start = time.monotonic()

    # ======================================================
    # LOOP PRINCIPAL - CAPTURA E EXIBICAO
    # ======================================================

    try:

        while not stop.is_set():

            ok, frame = cap.read()

            if not ok:

                if (
                    args.show
                    and cv2.waitKey(1) & 0xff == 27
                ):
                    break

                stop.wait(0.05)

                continue

            now = time.monotonic()

            # Disponibiliza o frame mais recente ao OCR.

            with lock:

                camera_state['frame'] = frame
                camera_state['seq'] += 1
                camera_state['last_frame'] = now

                current_labels = labels.copy()

            # Calcula a taxa real de captura.

            count += 1

            elapsed = now - fps_start

            if elapsed >= 1:

                fps = count / elapsed

                fps_start = now
                count = 0

            # A exibicao nao espera pelo OCR.

            if args.show:

                preview = frame.copy()

                height, width = preview.shape[:2]

                for r in regions:

                    a = (
                        int(r['x'] * width),
                        int(r['y'] * height)
                    )

                    b = (
                        int(
                            (r['x'] + r['width']) * width
                        ),
                        int(
                            (r['y'] + r['height']) * height
                        )
                    )

                    cv2.rectangle(
                        preview,
                        a,
                        b,
                        (0, 255, 170),
                        2
                    )

                    label = (
                        r['local']
                        + ' '
                        + current_labels.get(
                            r['local'],
                            '-'
                        )
                    )

                    cv2.putText(
                        preview,
                        label,
                        (a[0] + 5, a[1] + 25),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.7,
                        (0, 255, 170),
                        2
                    )

                # Indicador de FPS.

                cv2.putText(
                    preview,
                    f'FPS: {fps:.1f}',
                    (10, height - 15),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.65,
                    (0, 255, 170),
                    2
                )

                cv2.imshow(
                    'Smart Parking - LPR',
                    preview
                )

                key = cv2.waitKey(1) & 0xff

                if key == 27:
                    break

                if cv2.getWindowProperty(
                    'Smart Parking - LPR',
                    cv2.WND_PROP_VISIBLE
                ) < 1:
                    break

    except KeyboardInterrupt:

        pass

    # ======================================================
    # ENCERRAMENTO SEGURO
    # ======================================================

    finally:

        print('[LPR] Encerrando leitor...')

        stop.set()

        cap.release()

        if args.show:

            cv2.destroyAllWindows()

        ocr_worker.join()
        worker.join()

        for r in regions:

            try:

                heartbeat(
                    args.api,
                    r['local'],
                    False,
                    'Leitor encerrado'
                )

            except (OSError, ValueError):

                pass

        print('[LPR] Leitor encerrado.')

    if ocr_error:

        raise RuntimeError(
            'Falha no processamento OCR'
        ) from ocr_error[0]


if __name__ == '__main__':

    main()
