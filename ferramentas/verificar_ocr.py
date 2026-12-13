"""Teste de software em imagem sintetica; nao acessa camera nem envia placas."""
import json
from pathlib import Path
import sys

import cv2
import easyocr
from PIL import Image, ImageDraw, ImageFont
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'sensors' / 'lpr'))
from lpr_camera import best_plate


def main():
    font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 120)
    image = Image.new('RGB', (1000, 260), 'white')
    draw = ImageDraw.Draw(image)
    draw.text((60, 55), 'ABC1D23', font=font, fill='black')
    target = Path(__file__).resolve().parents[1] / '.setup' / 'placa-sintetica.png'
    target.parent.mkdir(exist_ok=True)
    image.save(target)
    reader = easyocr.Reader(['en'], gpu=False, download_enabled=False, verbose=False)
    texts = reader.readtext(str(target), detail=0, allowlist='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')
    plate = best_plate(texts)
    result = {'tipo': 'imagem sintetica; sem webcam e sem envio HTTP', 'placaEsperada': 'ABC1D23',
              'placaLida': plate, 'textos': texts, 'opencv': cv2.__version__,
              'easyocr': easyocr.__version__, 'torch': torch.__version__}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if plate != 'ABC1D23':
        raise SystemExit('OCR da imagem sintetica nao confirmou o texto esperado.')


if __name__ == '__main__':
    main()
