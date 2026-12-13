"""Insere evidências locais no artigo existente, sem recriar seu modelo editorial."""
from pathlib import Path
from zipfile import ZipFile
from xml.dom import minidom
from xml.sax.saxutils import escape
import argparse
import hashlib
import json
import re
import shutil
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--base', required=True)
parser.add_argument('--output', required=True)
parser.add_argument('--audit', required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
base, output, audit = Path(args.base), Path(args.output), Path(args.audit)
assets = root / 'documentacao/artigo/imagens'
assets.mkdir(parents=True, exist_ok=True)
audit.mkdir(parents=True, exist_ok=True)
with ZipFile(base) as archive:
    original = archive.read('word/document.xml')
    dom = minidom.parseString(original)
    rels = minidom.parseString(archive.read('word/_rels/document.xml.rels'))
    types = minidom.parseString(archive.read('[Content_Types].xml'))
paras = list(dom.getElementsByTagName('w:p'))
tables = list(dom.getElementsByTagName('w:tbl'))
assert len(tables) == 10 and not dom.getElementsByTagName('w:drawing')
def txt(node):
    return ''.join(c.data for t in node.getElementsByTagName('w:t') for c in t.childNodes if c.nodeType == c.TEXT_NODE)
before = [txt(p) for p in paras]
def find(prefix):
    matches = [p for p in paras if txt(p).startswith(prefix)]
    assert len(matches) == 1, (prefix, len(matches))
    return matches[0]
def new_p(template, value=''):
    p = template.cloneNode(True)
    r = next(iter(p.getElementsByTagName('w:r')), None)
    rpr = r.getElementsByTagName('w:rPr')[0].cloneNode(True) if r is not None and r.getElementsByTagName('w:rPr') else None
    for child in list(p.childNodes):
        if child.nodeName != 'w:pPr': p.removeChild(child)
    run = dom.createElement('w:r')
    if rpr is not None: run.appendChild(rpr)
    t = dom.createElement('w:t'); t.appendChild(dom.createTextNode(value))
    run.appendChild(t); p.appendChild(run)
    return p
def set_text(p, value):
    # Manter as propriedades do parágrafo e de seus trechos ao alterar referências.
    nodes = list(p.getElementsByTagName('w:t'))
    from difflib import SequenceMatcher
    old = txt(p)
    owners = [i for i,n in enumerate(nodes) for _ in range(len(''.join(c.data for c in n.childNodes if c.nodeType == c.TEXT_NODE)))]
    chunks = [''] * len(nodes)
    for tag,a,b,c,d in SequenceMatcher(None,old,value,autojunk=False).get_opcodes():
        if tag == 'equal':
            for k in range(a,b): chunks[owners[k]] += old[k]
        elif tag in ('insert','replace'): chunks[owners[a] if a < len(owners) else owners[-1]] += value[c:d]
    for n,v in zip(nodes,chunks):
        while n.firstChild: n.removeChild(n.firstChild)
        n.appendChild(dom.createTextNode(v))
        if v and (v[0].isspace() or v[-1].isspace()): n.setAttribute('xml:space','preserve')
    assert txt(p) == value
def after(anchor, nodes):
    for node in nodes:
        anchor.parentNode.insertBefore(node, anchor.nextSibling); anchor = node
def keep(p, enabled=True):
    props = next((c for c in p.childNodes if c.nodeName == 'w:pPr'), None)
    if props is None:
        props = dom.createElement('w:pPr'); p.insertBefore(props,p.firstChild)
    for n in list(props.getElementsByTagName('w:keepNext')): props.removeChild(n)
    if enabled: props.appendChild(dom.createElement('w:keepNext'))
def centered(p):
    props = p.getElementsByTagName('w:pPr')[0]
    for n in list(props.getElementsByTagName('w:jc')): props.removeChild(n)
    jc = dom.createElement('w:jc'); jc.setAttribute('w:val','center'); props.appendChild(jc)
    for n in list(props.getElementsByTagName('w:ind')): props.removeChild(n)
    for n in list(props.getElementsByTagName('w:spacing')): props.removeChild(n)
    spacing = dom.createElement('w:spacing')
    for k,v in [('before','60'),('after','60'),('line','240'),('lineRule','auto')]: spacing.setAttribute('w:'+k,v)
    props.appendChild(spacing)

caption_template = find('Tabela 1.')
source_template = next(p for p in paras if txt(p).startswith('Fonte: Elaborado'))
body_template = find('A solução opera em rede local:') if any(txt(p).startswith('A solução opera em rede local:') for p in paras) else find('A implementação adota cliente-servidor')

# Renumerar os quadros posteriores à separação dos requisitos.
for p in paras:
    value = txt(p)
    replacement = re.sub(r'Quadro ([3-7])\b', lambda m:'Quadro '+str(int(m[1])+1), value)
    if value != replacement: set_text(p,replacement)
requirements_intro = find('O Quadro 2 apresenta onze requisitos')
set_text(requirements_intro, txt(requirements_intro).replace('O Quadro 2 apresenta', 'Os Quadros 2 e 3 apresentam'))
req_caption = find('Quadro 2. Requisitos funcionais e não funcionais')
set_text(req_caption, 'Quadro 2. Requisitos funcionais do protótipo.')
req_table = tables[1]
rows = [n for n in req_table.childNodes if n.nodeName == 'w:tr']
rnf_table = req_table.cloneNode(True)
for row in [n for n in rnf_table.childNodes if n.nodeName == 'w:tr'][1:]:
    if not txt(row).startswith('RNF'): rnf_table.removeChild(row)
for row in rows[1:]:
    if txt(row).startswith('RNF'): req_table.removeChild(row)
rnf_caption = new_p(caption_template, 'Quadro 3. Requisitos não funcionais do protótipo.')
rf_source = new_p(source_template,'Fonte: Elaborado pelos autores a partir das regras e dos contratos implementados.')
after(req_table,[rf_source,rnf_caption,rnf_table])
keep(rnf_caption)

# Síntese com um trabalho por linha: evita sete colunas estreitas no formato da revista.
comparison = [
['Referência','Detecção / abordagem','Alocação e reserva','Conflito / identificação','Relação com o protótipo'],
['Castro et al. (2017)','Imagens; nós de sensores sem fio.','Divulgação de disponibilidade; vínculo ao ticket não descrito.','Reorganização de reservas e placa não descritas.','Referência nacional de monitoramento e acesso móvel.'],
['Nascimento Junior et al. (2020)','Arduino e sensores de efeito Hall.','Detecção por vaga; atribuição ao titular não descrita.','Realocação com identificação por placa não descrita.','Alternativa de tecnologia de presença.'],
['Coelho et al. (2023)','Ultrassom, ESP8266, Firebase e Flutter.','Exibição de vagas disponíveis.','Tratamento conjunto de ticket, identidade e realocação não descrito.','Comparação com integração embarcada e aplicativo.'],
['Geng e Cassandras (2013)','Alocação dinâmica com programação inteira mista.','Atribui e reserva recursos com atualização das decisões.','Restrições evitam conflitos entre reservas no modelo proposto.','Referência internacional de alocação; este protótipo usa ordem ordinal, sem aquele otimizador.'],
['Shoup (2006)','Modelo analítico da circulação à procura de vaga.','Não apresenta sistema de reserva por ticket.','Não se aplica à implementação de OCR ou de falha de nó.','Referencial internacional do problema de procura, sem comparação de funcionalidades de software.'],
['TKH Security — Park Assist M5','Câmeras, orientação luminosa e reconhecimento de placas.','Recursos conforme a documentação comercial consultada.','Monitoramento, LPR e localização de veículo; regra específica de realocação não avaliada.','Produto comercial; comparação documental, sem ensaio de custo ou desempenho.'],
['Este trabalho','ESP32/AJ-SR04M; câmera/OCR independente; execução local.','Menor ordem disponível; ticket e reserva de 120 s.','Presença e identidade; realocação e FIFO de titulares prejudicados.','Bancada com dois nós observados e um caso de indisponibilidade; regras verificadas por cenários.'],
]
def make_table(template, data):
    table = template.cloneNode(True)
    old_rows = [n for n in table.childNodes if n.nodeName == 'w:tr']
    for row in old_rows: table.removeChild(row)
    for i, values in enumerate(data):
        row = old_rows[0 if i == 0 else 1].cloneNode(True)
        cells = [n for n in row.childNodes if n.nodeName == 'w:tc']
        assert len(cells) == len(values)
        for cell,value in zip(cells,values):
            ps = list(cell.getElementsByTagName('w:p'))
            cell.replaceChild(new_p(ps[0],value),ps[0])
            for p in ps[1:]: p.parentNode.removeChild(p)
            keep(cell.getElementsByTagName('w:p')[0],i==0)
        table.appendChild(row)
    return table
tables[0].parentNode.replaceChild(make_table(tables[0],comparison),tables[0])
comparison_source = find('Fonte: Elaborado pelos autores com base em Castro')
set_text(comparison_source,'Fonte: Elaborado pelos autores com base em Castro et al. (2017), Nascimento Junior et al. (2020), Coelho et al. (2023), Geng e Cassandras (2013), Shoup (2006) e TKH Security ([s. d.]). Nota: “não descrito” se refere às fontes consultadas; não demonstra inexistência do recurso. O estudo de Shoup fundamenta o problema, sem ser um sistema embarcado comparável funcionalmente.')

# Copiar os arquivos originais sem recortar ou recomprimir seus pixels.
photo_dir = Path('C:/Users/lekla/Downloads')
prints = Path('D:/lekla/Documents/Prints')
files = {
 'operacao-bancada.jpeg': photo_dir/'WhatsApp Image 2026-12-12 at 21.49.05.jpeg',
 'bancada-visao-geral.jpeg': photo_dir/'WhatsApp Image 2026-12-12 at 21.49.06.jpeg',
 'bancada-sondas.jpeg': photo_dir/'WhatsApp Image 2026-12-12 at 21.49.07.jpeg',
 'mensagens-mqtt.png': prints/'Screenshot_156.png',
 'entrada-ticket-ocr.png': prints/'Screenshot_147.png',
 'acompanhamento-ocr.png': prints/'Screenshot_148.png',
 'ticket-expirado.png': prints/'Screenshot_149.png',
 'painel-operacao.png': prints/'Screenshot_150.png',
 'diagnostico-nos.png': prints/'Screenshot_155.png',
}
for name,path in files.items():
    assert path.is_file(),path
    shutil.copy2(path,assets/name)

# O menu foi enviado sem arquivo de imagem: reproduzir seu texto a partir do lançador.
launcher = (root/'INICIAR.cmd').read_text(encoding='utf-8-sig')
lines=[]
for line in launcher.splitlines():
    if line.startswith('echo '): lines.append(line[5:])
    elif line == 'echo.': lines.append('')
    elif line.startswith('choice '):
        lines += ['Escolha uma opcao:']; break
font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf',23)
width = max(int(font.getlength(line)) for line in lines)+48
menu = Image.new('RGB',(width,len(lines)*32+40),'#0c0c0c')
draw = ImageDraw.Draw(menu)
for i,line in enumerate(lines): draw.text((24,20+i*32),line,font=font,fill='#eeeeee')
menu.save(assets/'menu-iniciar.png')

next_rel = max([int(n.getAttribute('Id')[3:]) for n in rels.getElementsByTagName('Relationship') if re.fullmatch(r'rId\d+',n.getAttribute('Id'))]+[0])+1
media = {}
relationships = {}
for name in list(files)+['menu-iniciar.png']:
    rid='rId'+str(next_rel); next_rel += 1
    target='media/artigo-20261213-'+name
    rel=rels.createElement('Relationship')
    for key,value in [('Id',rid),('Type','http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'),('Target',target)]:rel.setAttribute(key,value)
    rels.documentElement.appendChild(rel)
    media['word/'+target]=(assets/name).read_bytes()
    relationships[name]=rid
for extension,content_type in [('png','image/png'),('jpeg','image/jpeg')]:
    if not any(n.getAttribute('Extension')==extension for n in types.getElementsByTagName('Default')):
        n=types.createElement('Default'); n.setAttribute('Extension',extension); n.setAttribute('ContentType',content_type); types.documentElement.appendChild(n)

figure_manifest=[]
drawing_id=1000
def image_run(name,width_cm=None,height_cm=None,crop=None):
    global drawing_id
    drawing_id += 1
    image=Image.open(assets/name)
    iw,ih=image.size
    x0,y0,x1,y1=crop or (0,0,iw,ih)
    if height_cm is not None: width_cm=height_cm*(x1-x0)/(y1-y0)
    else: height_cm=width_cm*(y1-y0)/(x1-x0)
    cx,cy=round(width_cm*360000),round(height_cm*360000)
    crop_xml='' if crop is None else '<a:srcRect l="%d" t="%d" r="%d" b="%d"/>'%(round(x0/iw*100000),round(y0/ih*100000),round((iw-x1)/iw*100000),round((ih-y1)/ih*100000))
    xml=f'''<w:r xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="{drawing_id}" name="{escape(name)}" descr="{escape(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="{escape(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="{relationships[name]}"/>{crop_xml}<a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'''
    return dom.importNode(minidom.parseString(xml).documentElement,True)
def picture_p(specs):
    p=new_p(caption_template); centered(p); keep(p)
    for spec in specs:
        p.appendChild(image_run(**spec))
        r=dom.createElement('w:r'); t=dom.createElement('w:t'); t.setAttribute('xml:space','preserve'); t.appendChild(dom.createTextNode('  ')); r.appendChild(t); p.appendChild(r)
    return p
def figure(number,title,panels,source='Fonte: Acervo dos autores (2026).'):
    caption=new_p(caption_template,f'Figura {number}. {title}'); centered(caption); keep(caption)
    nodes=[caption]+[picture_p(specs) for specs in panels]
    last=new_p(source_template,source); centered(last); keep(last,False); nodes.append(last)
    figure_manifest.append({'numero':number,'legenda':title,'arquivos':list(dict.fromkeys(spec['name'] for specs in panels for spec in specs)),'fonte':source})
    return nodes

environment=body_template
after(environment,[new_p(body_template,'A Figura 1 apresenta as opções do lançador local. A opção 4 seleciona o leitor em A-02, enquanto a opção T inicia o diagnóstico OCR em A-01; o ponto deve corresponder ao enquadramento utilizado. As opções de configuração e gravação são ferramentas de preparação, e não resultados de validação das peças.')]+figure(1,'Menu de inicialização e ferramentas locais (reprodução textual do lançador).',[[{'name':'menu-iniciar.png','width_cm':14.8}]],'Fonte: Elaborado pelos autores a partir de INICIAR.cmd.'))

interface=find('O painel e a entrada são acessados')
interface_nodes=[new_p(body_template,'As Figuras 2 a 4 documentam as interfaces da sessão de bancada. O painel distingue a vaga em confirmação de vacância, a vaga sem leitura válida e a vaga livre. A entrada apresenta ticket e QR; o acompanhamento mostra o prazo e seu encerramento. As capturas são registros pontuais, não medições de latência ou acurácia.')]
interface_nodes+=figure(2,'Painel operacional: A-01 em confirmação de vacância, A-02 sem leitura válida e A-03 livre.',[[{'name':'painel-operacao.png','width_cm':14.8}]])
interface_nodes+=figure(3,'Emissão do ticket com QR Code e visualização do leitor OCR em A-01 (recorte da captura).',[[{'name':'entrada-ticket-ocr.png','width_cm':14.8,'crop':(1020,170,2435,1390)}]])
interface_nodes+=figure(4,'Acompanhamento individual: (a) ticket durante a janela de estacionamento; (b) expiração após 120 s sem conclusão identificada. Recorte à esquerda.',[[{'name':'acompanhamento-ocr.png','height_cm':12.0,'crop':(1060,205,1515,1160)},{'name':'ticket-expirado.png','height_cm':12.0}]])
interface_nodes.append(new_p(body_template,'Na captura da Figura 3, a câmera está associada a A-01 e o ticket foi atribuído a A-03. A leitura da placa naquele ponto, isoladamente, não comprova o estacionamento identificado do titular em A-03. A Figura 4 registra a expiração desse ticket; não se interpreta o conjunto como demonstração física completa da realocação.'))
after(interface,interface_nodes)

physical=find('O protótipo físico está montado')
physical_nodes=[new_p(body_template,'As Figuras 5 e 6 registram a montagem dos três conjuntos e a operação em bancada. A presença física de três placas nas fotografias não comprova que todas transmitiam dados válidos: a comunicação observada de dois nós e o caso de indisponibilidade são discriminados nas Figuras 7 e 8.')]
physical_nodes+=figure(5,'Montagem em protoboards: (a) visão geral dos três conjuntos ESP32/AJ-SR04M; (b) disposição das sondas e dos cabos de alimentação.',[[{'name':'bancada-visao-geral.jpeg','width_cm':13.2}],[{'name':'bancada-sondas.jpeg','width_cm':13.2}]])
physical_nodes+=figure(6,'Operação do software e acompanhamento da preparação do protótipo no computador.',[[{'name':'operacao-bancada.jpeg','width_cm':8.0}]])
physical_nodes+=figure(7,'Diagnóstico dos nós: A-01 e A-03 com leitura disponível e A-02 sem leitura válida.',[[{'name':'diagnostico-nos.png','width_cm':14.8}]])
physical_nodes+=figure(8,'Extratos de mensagens MQTT de A-01 e A-03, com identidade, estado, validade, distância e sequência (recortes da mesma captura).',[[{'name':'mensagens-mqtt.png','width_cm':14.8,'crop':(0,45,1339,360)}],[{'name':'mensagens-mqtt.png','width_cm':14.8,'crop':(0,650,1339,1190)}]])
physical_nodes.append(new_p(body_template,'A Figura 7 evidencia a resposta conservadora à ausência de comunicação de A-02: sem leitura válida, a vaga não integra as novas ofertas. A Figura 8 documenta mensagens recebidas dos outros nós. O estado publicado pelo firmware resulta do filtro de leituras concordantes; distanceCm registra a amostra de distância disponível na publicação, que pode coexistir com o estado anterior durante uma transição. As capturas não constituem aferição instrumental dos sensores.'))
after(physical,physical_nodes)

ocr=find('OpenCV e EasyOCR processam os cartões')
set_text(ocr,'OpenCV e EasyOCR processam os cartões, normalizam os caracteres e exigem duas leituras iguais antes do envio. O leitor aceita ponto fixo, regiões não sobrepostas e várias câmeras configuradas em JSON, com captura independente e OCR compartilhado no modo multicâmera. As regiões dependem de enquadramento e não rastreiam veículos. A bancada dispõe de uma webcam, associada a um ponto configurável; nas Figuras 3 e 4, o leitor está em A-01. A entrada pode ser cadastrada manualmente. Uma leitura em A-01 não identifica automaticamente o ocupante de A-02 ou A-03; confirmar tickets nesses pontos exige sua própria cobertura e associação. Cartões fictícios e alvos planos podem acompanhar carrinhos, respeitada a faixa útil. Heartbeat comunica o estado do leitor, sem comprovar acurácia de reconhecimento.')
flow=find('O fluxo implementado compreende entrada')
value=txt(flow)
value=value.replace('Com câmera fixa em A-02, a identificação visual limita-se a esse ponto. O uso de A-02 como nó indisponível demonstra a exclusão conservadora dessa vaga, mas não valida fisicamente o conflito com OCR nesse ponto;', 'A identificação visual limita-se ao ponto configurado da webcam, A-01 nas capturas apresentadas. O uso de A-02 como nó indisponível demonstra a exclusão conservadora dessa vaga, mas não valida fisicamente o conflito com OCR;')
set_text(flow,value)

assert len(dom.getElementsByTagName('w:tbl'))==11
assert len(dom.getElementsByTagName('w:drawing'))==11
assert [txt(p) for p in dom.getElementsByTagName('w:p')][:28]==before[:28]
full='\n'.join(txt(p) for p in dom.getElementsByTagName('w:p'))
assert not re.search(r'\bDSR\b|design\s+science|Hevner',full,re.I)
assert not re.search(r'\b(multas?|cobranças?|pagamentos?)\b',full,re.I)
for p in ['w:sectPr']:
    assert [n.toxml() for n in minidom.parseString(original).getElementsByTagName(p)]==[n.toxml() for n in dom.getElementsByTagName(p)]
modified=dom.toxml(encoding='UTF-8')
changes={'word/document.xml':modified,'word/_rels/document.xml.rels':rels.toxml(encoding='UTF-8'),'[Content_Types].xml':types.toxml(encoding='UTF-8')}
with ZipFile(base) as source, ZipFile(output,'w') as target:
    for item in source.infolist(): target.writestr(item,changes.get(item.filename,source.read(item)))
    for name,data in media.items(): target.writestr(name,data)
with ZipFile(base) as source,ZipFile(output) as target:
    changed=[n for n in source.namelist() if source.read(n)!=target.read(n)]
    assert set(changed)<=set(changes)
    assert target.testzip() is None

# Espelho Markdown, incluindo as mesmas imagens e os recortes informados nas legendas.
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
tree=ET.fromstring(modified)
def et_text(n): return ''.join((c.text or '') if c.tag==W+'t' else '\n' if c.tag==W+'br' else '' for c in n.iter())
rid_names={v:k for k,v in relationships.items()}
parts=['# Smart Parking — texto acadêmico sincronizado','Fonte: [artigo](Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx). Revisão de figuras e quadros em 13 de dezembro de 2026.']
for n in tree.find(W+'body'):
    if n.tag==W+'p':
        value=et_text(n).strip()
        if value: parts.append(('## ' if re.match(r'^[1-5](?:\.\d+){0,2}\s',value) or value in ['RESUMO','ABSTRACT','Resumen','REFERÊNCIAS'] else '')+value)
        for blip in n.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}blip'):
            name=rid_names[blip.attrib[R+'embed']]
            parts.append(f'![{name}](imagens/{name})')
    elif n.tag==W+'tbl':
        rows=[[et_text(c).strip().replace('|','\\|').replace('\n','<br>') for c in row.findall(W+'tc')] for row in n.findall(W+'tr')]
        lines=['| '+' | '.join(row)+' |' for row in rows]
        lines.insert(1,'| '+' | '.join(['---']*len(rows[0]))+' |'); parts.append('\n'.join(lines))
(audit/'MONOGRAFIA.md').write_text('\n\n'.join(parts)+'\n',encoding='utf-8')
manifest={'base':str(base),'saida':str(output),'figuras':figure_manifest,'arquivosOriginais':9,'menuReproduzidoDe':'INICIAR.cmd','objetosImagem':11,'tabelas':11,'quadrosRF':11,'quadrosRNF':7,'partesExistentesAlteradas':changed,'partesMidiaAdicionadas':list(media),'originaisPreservados':{n:hashlib.sha256(p.read_bytes()).hexdigest()==hashlib.sha256((assets/n).read_bytes()).hexdigest() for n,p in files.items()}}
(audit/'validacao-imagens.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in manifest.items() if k not in ['figuras','originaisPreservados','partesMidiaAdicionadas']},ensure_ascii=True))
