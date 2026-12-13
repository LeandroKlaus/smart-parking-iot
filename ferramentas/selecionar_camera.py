"""Preview local: escolhe uma webcam sem OCR, HTTP ou gravacao de imagens."""
import argparse
import json
import os
from pathlib import Path
import sys

import cv2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--diagnostico', action='store_true', help='Testa captura sem abrir janela ou salvar imagens')
    parser.add_argument('--multiplas', action='store_true', help='Escolhe varias cameras e associa cada uma a um ponto')
    parser.add_argument('--max-cameras', type=int, default=4, help='Quantidade de indices USB a verificar')
    args = parser.parse_args()
    if args.max_cameras < 1:
        parser.error('--max-cameras deve ser >= 1')
    settings = Path(os.environ['LOCALAPPDATA']) / 'SmartParkingPrototipo' / 'camera.json'
    saved = None
    if settings.exists():
        try:
            saved = int(json.loads(settings.read_text(encoding='utf-8'))['index'])
        except (ValueError, KeyError, OSError):
            pass
    print('Feche Camera do Windows, Teams e outros leitores antes de continuar.', flush=True)
    print('Os indices podem mudar quando voce troca a porta USB.', flush=True)
    indices = list(range(args.max_cameras))
    selected = []
    finish = False
    if saved in indices:
        indices.remove(saved)
        indices.insert(0, saved)
    available = 0
    for index in indices:
        cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
        try:
            ok, frame = False, None
            if cap.isOpened():
                for _ in range(15):
                    ok, frame = cap.read()
                    if ok:
                        break
            if not ok:
                print(f'Camera {index}: sem captura.', flush=True)
                continue
            available += 1
            print(f'Camera {index}: captura OK, {frame.shape[1]}x{frame.shape[0]}.', flush=True)
            if args.diagnostico:
                continue
            print('Na imagem: S = usar; N = proxima; F = concluir selecao; ESC = cancelar.', flush=True)
            while ok:
                cv2.putText(frame, f'Camera {index} | S: usar | N: proxima | F: concluir | ESC: sair',
                            (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 0), 2)
                cv2.imshow('Escolher webcam - Smart Parking', frame)
                key = cv2.waitKey(30) & 0xff
                if key in (ord('s'), ord('S')):
                    if args.multiplas:
                        cv2.destroyAllWindows()
                        while True:
                            local = input(f'Camera {index}: informe entrada, A-01, A-02 ou A-03: ').strip()
                            local = 'entrada' if local.lower() == 'entrada' else local.upper()
                            if local not in ('entrada', 'A-01', 'A-02', 'A-03'):
                                print('Ponto invalido. Digite um dos quatro nomes indicados.', flush=True)
                            elif any(c['local'] == local for c in selected):
                                print('Esse ponto ja tem camera. Escolha outro.', flush=True)
                            else:
                                break
                        selected.append({'camera': index, 'local': local})
                        print(f'Camera {index} associada a {local}.', flush=True)
                        break
                    settings.parent.mkdir(parents=True, exist_ok=True)
                    settings.write_text(json.dumps({'index': index}, indent=2), encoding='utf-8')
                    print(f'Camera {index} escolhida. Iniciando leitor...', flush=True)
                    return 0
                if key in (ord('n'), ord('N')):
                    break
                if key in (ord('f'), ord('F')):
                    finish = True
                    break
                if key == 27 or cv2.getWindowProperty('Escolher webcam - Smart Parking', cv2.WND_PROP_VISIBLE) < 1:
                    return 1
                ok, frame = cap.read()
        finally:
            cap.release()
            cv2.destroyAllWindows()
        if finish:
            break
    if args.diagnostico:
        return 0 if available else 1
    if args.multiplas and selected:
        destination = settings.with_name('cameras.json')
        destination.parent.mkdir(parents=True, exist_ok=True)
        if destination.exists():
            import shutil
            from datetime import datetime
            shutil.copy2(destination, str(destination) + '.' + datetime.now().strftime('%Y%m%d-%H%M%S-%f') + '.bak')
        destination.write_text(json.dumps({'cameras': selected}, indent=2), encoding='utf-8')
        print('Configuracao salva:', destination, flush=True)
        return 0
    print('Nenhuma camera escolhida. Reabra o atalho para tentar novamente.', flush=True)
    return 1


if __name__ == '__main__':
    sys.exit(main())
