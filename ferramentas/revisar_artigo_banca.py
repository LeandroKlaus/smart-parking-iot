"""Revisão de conteúdo do artigo, preservando os estilos do DOCX de referência."""
from pathlib import Path
from zipfile import ZipFile
from xml.dom import minidom
from difflib import SequenceMatcher
import argparse
import json
import re
import xml.etree.ElementTree as ET

parser = argparse.ArgumentParser()
parser.add_argument('--base', required=True)
parser.add_argument('--output', required=True)
parser.add_argument('--evidence-dir', required=True)
args = parser.parse_args()
base, output, evidence = Path(args.base), Path(args.output), Path(args.evidence_dir)
with ZipFile(base) as archive:
    original_xml = archive.read('word/document.xml')
dom = minidom.parseString(original_xml)
paras = list(dom.getElementsByTagName('w:p'))
assert len(paras) == 376, 'Esta revisão exige o artigo de referência com 376 parágrafos XML.'

def text(node):
    return ''.join(c.data for t in node.getElementsByTagName('w:t') for c in t.childNodes if c.nodeType == c.TEXT_NODE)

before = [text(p) for p in paras]
updates = {
29: 'Informar disponibilidade não assegura que uma vaga permaneça livre durante o deslocamento do motorista. Este trabalho apresenta um sistema de alocação dinâmica baseado em Internet das Coisas, desenvolvido por pesquisa aplicada, prototipação incremental e verificação funcional. A arquitetura cliente-servidor organiza percepção, comunicação, processamento e aplicação, integrando ESP32, sensores AJ-SR04M, MQTT, identificação por câmera e OCR, interfaces web com Socket.IO e persistência SQLite. A bancada está montada para três vagas; A-01 e A-03 transmitiram leituras reais ao software, enquanto A-02 permanece com falha de conexão. O servidor atribui a vaga disponível de menor ordem ao ticket, correlaciona presença e identidade e realoca o titular prejudicado por outro ocupante, com fila FIFO quando necessário. A reserva mantém prazo original de 120 segundos. Ausência de eco, falha ou perda de comunicação tornam a vaga indisponível para novas reservas, sem apagar seu histórico. O acompanhamento individual utiliza QR Code e token, com consulta antes de dirigir ou após estacionar em local seguro. A regressão computacional executou nove cenários e 141 asserções, discriminadas por cenário e limpeza final. Esses resultados verificam regras e contratos; não representam acurácia dos sensores, do OCR ou validação simultânea dos três nós. A contribuição consiste na integração rastreável entre sensoriamento, atribuição e tratamento de conflitos.',
34: 'Reporting availability does not ensure that a parking space remains free while a driver approaches it. This work presents an Internet of Things-based dynamic parking allocation system developed through applied research, incremental prototyping and functional verification. Its client-server architecture separates sensing, communication, processing and application, combining ESP32 boards, AJ-SR04M sensors, MQTT, camera-based OCR, Socket.IO web interfaces and SQLite persistence. The physical setup is assembled for three spaces; A-01 and A-03 transmitted real readings to the software, whereas A-02 still has a connection failure. The server assigns the lowest-order available space to each ticket, correlates presence with identity and reallocates the affected driver when another vehicle occupies the assigned space, using a FIFO queue when required. Reservations retain their original 120-second deadline. Missing echoes, faults and communication loss make a space unavailable for new reservations without deleting its history. Individual tracking uses a QR Code and token and must be consulted before driving or after parking safely. Computational regression executed nine scenarios and 141 assertions, itemized by scenario and final cleanup. These results verify rules and contracts; they do not establish sensor or OCR accuracy or simultaneous validation of all three nodes. The contribution is a traceable integration of sensing, allocation and conflict handling.',
39: 'Informar disponibilidad no asegura que una plaza permanezca libre durante el desplazamiento del conductor. Este trabajo presenta un sistema de asignación dinámica basado en Internet de las Cosas, desarrollado mediante investigación aplicada, prototipado incremental y verificación funcional. La arquitectura cliente-servidor organiza percepción, comunicación, procesamiento y aplicación e integra ESP32, sensores AJ-SR04M, MQTT, identificación mediante cámara y OCR, interfaces web con Socket.IO y persistencia SQLite. La bancada está montada para tres plazas; A-01 y A-03 transmitieron lecturas reales al software, mientras A-02 mantiene una falla de conexión. El servidor asigna al ticket la plaza disponible de menor orden, relaciona presencia e identidad y reasigna al conductor afectado por otro ocupante, con cola FIFO cuando es necesario. La reserva conserva su plazo original de 120 segundos. La ausencia de eco, las fallas y la pérdida de comunicación impiden nuevas reservas de la plaza sin borrar su historial. El seguimiento individual utiliza código QR y token y debe consultarse antes de conducir o después de estacionar en un lugar seguro. La regresión computacional ejecutó nueve escenarios y 141 aserciones, desglosadas por escenario y limpieza final. Estos resultados verifican reglas y contratos; no representan precisión de sensores u OCR ni validación simultánea de los tres nodos. La contribución consiste en integrar detección, asignación y tratamiento de conflictos de manera trazable.',
44: 'A disponibilidade de estacionamento integra o problema da mobilidade urbana. Pereira et al. (2021) discutem mudanças no uso do transporte coletivo e individual no Brasil, oferecendo contexto para a demanda por infraestrutura urbana. Como referencial técnico do problema de procura, Shoup (2006) analisa a circulação de veículos em busca de vagas e suas relações com congestionamento e decisões dos motoristas. Seus resultados referem-se aos contextos investigados e não constituem uma medição de Manaus ou do estacionamento deste projeto.',
45: 'O problema específico deste estudo é a diferença entre observar uma vaga livre e assegurar uma atribuição consistente até a chegada do veículo. Geng e Cassandras (2013) descrevem a competição por vagas indicada por sistemas de orientação e propõem alocação com reservas. Essa literatura fundamenta o tratamento da vaga como recurso compartilhado cujo estado muda durante o deslocamento. Não se pressupõe que informar disponibilidade, isoladamente, elimine conflitos entre usuários.',
46: 'Sistemas de orientação podem divulgar disponibilidade por indicadores e interfaces digitais; soluções comerciais também incluem reconhecimento de placas e recursos de gestão. Portanto, não se caracteriza todo o mercado como passivo nem se reivindica a criação da reserva de estacionamento. Formula-se a questão de pesquisa: como integrar sensoriamento de presença, identificação independente e regras de atribuição para manter a indicação ao titular de um ticket quando outro veículo ocupa sua vaga, sem ofertar pontos com leitura inválida?',
47: 'O sistema implementado atribui, na emissão do ticket, a vaga disponível de menor valor ordinal e fornece acompanhamento individual por QR Code e token. A reserva mantém prazo original de 120 s. Presença por ESP32/MQTT e identificação por câmera/HTTP cumprem responsabilidades distintas: a primeira informa ocupação, e a segunda permite correlacionar o ocupante com o ticket. Diante de conflito identificado, o titular prejudicado recebe outra vaga ou aguarda em fila, respeitado o prazo original enquanto não estacionou. A bancada física foi montada e houve comunicação real de A-01 e A-03; a regressão em ambiente separado verifica situações que não foram reproduzidas integralmente com as peças.',
48: 'A justificativa técnica é manter consistentes a atribuição de vaga, a presença observada e a identidade informada. No plano operacional, o sistema torna explícitos o conflito, a realocação e a indisponibilidade por falha, em vez de converter ausência de informação em disponibilidade. A contribuição é a implementação integrada dessas responsabilidades em um protótipo local e sua verificação rastreável. Redução do tempo de procura, benefícios ambientais e aceitação pelos motoristas são hipóteses de aplicação, sem efeito quantitativo demonstrado pelos ensaios apresentados.',
51: 'O objetivo geral é desenvolver e verificar um protótipo de alocação dinâmica de vagas baseado em Internet das Coisas, com sensoriamento e identificação veicular independentes, atribuição por ordem ordinal e tratamento de conflitos. São objetivos específicos:',
53: 'b) integrar três identificadores de vaga a nós ESP32 com sensores AJ-SR04M, documentando pinagem, alimentação, comunicação MQTT e limites da montagem física efetivamente observada;',
58: 'g) verificar contratos, falhas de leitura, expiração de reservas, recuperação e isolamento dos tickets, distinguindo evidência física de resultados automatizados;',
67: 'O ultrassom fornece distância a partir do tempo de propagação do sinal e dispensa iluminação para produzir essa medida. Geometria do alvo, posicionamento, materiais absorventes e zona cega podem impedir um retorno utilizável; uma leitura ausente não demonstra vaga vazia. Neste protótipo, o sensor informa presença e a câmera fornece identidade. Nascimento Junior et al. (2020) utilizam efeito Hall, mostrando que diferentes tecnologias podem cumprir a função de detecção sem alterar a necessidade de validar os dados recebidos.',
70: 'MQTT adota publicação/assinatura e é padronizado pela OASIS (2014). Os ESP32 publicam em tópicos exclusivos por vaga; o broker Aedes distribui as mensagens ao servidor, desacoplando produtor e consumidor. Os dispositivos compartilham a rede local, mas utilizam identificadores de cliente distintos. A conexão de um nó a uma vaga já cadastrada não exige alterar a regra central; ampliar o pátio exige configurar seus identificadores. Embora o protocolo ofereça retenção de mensagens, o modo físico rejeita mensagens retidas como prova de leitura atual. O broker embarcado não restaura mensagens após reinício. Credenciais de acesso e atualização periódica não substituem criptografia ou garantia de entrega.',
74: 'O reconhecimento automático de placas (Automatic License Plate Recognition, ALPR) compreende etapas de localização e reconhecimento dos caracteres. Laroca et al. (2018) apresentam uma abordagem baseada em YOLO e mostram que os resultados dependem da base de imagens e das condições de captura. Esse trabalho é referência sobre a dificuldade da identificação visual; seu algoritmo e suas taxas não são resultados deste protótipo, que utiliza OpenCV e EasyOCR. Aqui, uma falha de OCR afeta a identificação, enquanto o sensor continua responsável pela presença. Essa separação não elimina a necessidade de reconhecer a placa para confirmar o primeiro estacionamento do titular ou identificar um conflito.',
77: 'Gerlough e Huber (1975) apresentam modelos probabilísticos de fluxo de tráfego. O gerador auxiliar adota intervalos exponenciais entre chegadas, associados à hipótese de contagens de Poisson. Trata-se de uma escolha de modelagem para exercitar demanda variável, sem ajuste a amostras de um estacionamento real e sem afirmar que todas as chegadas veiculares obedecem a essa distribuição.',
127: 'Fila FIFO para titulares realocados',
131: 'Sim (sem fila geral de entrada)',
134: 'A lacuna delimitada pelos trabalhos nacionais comparados é a ausência de descrição conjunta de vínculo ao ticket, confirmação temporizada e realocação do titular prejudicado, com tratamento explícito de leitura inválida. A literatura internacional já aborda alocação e reservas; portanto, a contribuição não é prioridade universal sobre esses conceitos. O recorte deste estudo é a integração reproduzível de componentes locais, contratos e regras de conflito, acompanhada de critérios verificáveis. A documentação comercial consultada descreve funcionalidades, mas não é um experimento comparativo de desempenho nem permite concluir que recursos não mencionados sejam inexistentes.',
135: 'O conflito é tratado como problema de atribuição: identifica-se a vaga efetivamente ocupada e reorganiza-se a indicação ao titular prejudicado. A comparação com trabalhos anteriores é qualitativa, limitada às fontes citadas, sem busca sistemática exaustiva ou avaliação de superioridade comercial.',
140: 'Trata-se de pesquisa aplicada, de caráter exploratório e descritivo, conduzida por desenvolvimento e prototipação incremental, com verificação funcional por cenários. A organização do trabalho acompanha práticas de engenharia de software: especificação de requisitos, definição arquitetural, implementação, integração e testes (Sommerville, 2016). Essa classificação descreve o procedimento realizado; não corresponde a experimento controlado com usuários, estudo estatístico de campo ou certificação do produto.',
141: 'O procedimento compreendeu revisão bibliográfica e documental; levantamento de requisitos; definição das camadas e dos contratos MQTT, HTTP e Socket.IO; implementação incremental de regras, interfaces, persistência e OCR; montagem dos nós físicos; observação de telemetria real; e execução de regressões automatizadas em bancos e portas isolados. A evidência física disponível abrange A-01 e A-03; A-02 ainda apresenta falha de conexão. Os cenários automatizados usam entradas sintéticas para tornar os conflitos repetíveis e não substituem a avaliação dos três nós em operação simultânea.',
144: 'O Quadro 2 apresenta onze requisitos funcionais (RF) e sete não funcionais (RNF), com comportamentos ou condições observáveis. Os códigos são utilizados na rastreabilidade dos cenários. A existência de um requisito não implica sua validação integral em campo: a cobertura física, a temporal e a computacional são explicitadas nas seções 3.4, 4.2 e 4.3.',
147: 'O Quadro 3 apresenta as tecnologias e as responsabilidades dos componentes da arquitetura.',
158: 'Socket.IO sobre WebSocket, com sincronização após reconexão',
169: 'A implementação adota cliente-servidor em rede local e quatro camadas lógicas: percepção/identificação, comunicação, processamento e aplicação. No computador, NestJS concentra API e Socket.IO na porta 3000 e o broker Aedes na porta 1883; Next.js atende na porta 3001. Cada ESP32 usa Wi-Fi de 2,4 GHz e publica por MQTT. Python, OpenCV e EasyOCR processam imagens e enviam placa e ponto por HTTP. SQLite mantém dados em arquivo local. O modo físico contém A-01, A-02 e A-03; a simulação separada contém 36 vagas e outro banco. Após preparar dependências e modelos, a operação local dispensa serviços externos de OCR, mensageria ou banco.',
172: 'A unidade principal de verificação é o cenário funcional. Em 12 de dezembro de 2026, testes/verificar-integracao.mjs executou nove cenários com API, cliente MQTT e Socket.IO, totalizando 141 asserções. Cada chamada HTTP confere seu status; verificações adicionais comparam estados, vínculos e eventos. Há 140 asserções nos nove cenários, incluindo uma reinicialização por cenário, e uma na limpeza final. A Tabela 2 discrimina essa contagem. O ambiente de regressão usa 36 vagas simuladas, banco temporário, confirmação e vacância de 1 s e espera de 1,3 s. Não se alteram os padrões físicos de 10 s e 120 s. Outras suítes exercitam o modo físico com mensagens sintéticas, recuperação, acesso e navegador. Nenhuma dessas contagens mede acurácia dos transdutores ou do OCR.',
178: 'A arquitetura cliente-servidor possui quatro camadas lógicas: percepção/identificação (ESP32, ultrassom e câmera), comunicação (Wi-Fi, MQTT, HTTP e Socket.IO), processamento (regras e persistência) e aplicação (interfaces web). O backend é um monólito modular NestJS em instância única, com integração orientada a eventos e broker embarcado; não utiliza microsserviços. Next.js oferece painel (/), entrada (/cancela), acompanhamento individual (/app), diagnóstico (/hardware) e roteiro operacional (/roteiro). Estados e telemetria chegam à operação por Socket.IO; cada motorista autorizado recebe eventos do próprio ticket. /demo pertence à simulação separada, e geração de presença e reset não ficam habilitados no modo físico.',
181: 'O servidor combina os estados do Quadro 4 com confirmação de presença, vacância e prazo independente para o primeiro estacionamento identificado do ticket. A saúde da leitura é uma condição adicional de oferta; indisponibilidade não equivale a vaga livre nem apaga o cadastro.',
199: 'Cada ESP32 publica em parking/<setor>/<vaga>, com deviceId, status, valid, distanceCm e telemetria. O servidor valida tópico, identidade e distância; occupied e vacant indicam presença e ausência válidas, e error e offline indicam indisponibilidade. Sem eco válido, o firmware informa erro; falha ou silêncio superior ao limite retira a vaga das opções de nova reserva. O diagnóstico apresenta “sem leitura válida” ou a causa da indisponibilidade, preservando cadastro, vínculos e histórico. O leitor envia POST /api/lpr com placa e local; entrada emite ou recupera ticket, e um identificador de vaga informa o ocupante. Câmera não cria presença. MQTT usa credenciais, OCR usa x-hardware-key e as interfaces operacionais exigem autorização. O motorista acessa somente o ticket autenticado por código e token. Esses controles não cifram o transporte local.',
200: 'Quadro 5. Tratamento da identificação veicular.',
214: 'Com presença confirmada e placa reconhecida, o servidor localiza o ticket ativo e o compara com a vaga atribuída, conforme o Quadro 6. Sem identidade, a vaga permanece fisicamente ocupada, mas o primeiro estacionamento do titular não é confirmado e seu prazo pode expirar.',
215: 'Quadro 6. Tratamento de conflitos de atribuição.',
230: 'O painel e a entrada são acessados pela operação no computador local. A entrada aceita placa válida por cadastro ou leitor e apresenta ticket, vaga, prazo e QR Code imprimível. O QR abre /app com código e token individual; conhecer apenas o código não concede acesso remoto. O motorista vê placa, vaga vigente, histórico, contagem para estacionar e duração desde a emissão. Realocações e expiração geram avisos; o som depende de ativação e página aberta, sem push em segundo plano. Socket.IO atualiza estados, telemetria, registros recentes e eventos, e a reconexão solicita um retrato atual. O mapa distingue presença/ausência medida, confirmação, vacância e indisponibilidade, com contagens locais baseadas nos prazos do servidor. Requisições auxiliares recuperam dados quando a conexão cai. Os temas claro e escuro ajustam fundo, textos e contraste. A impressão usa o navegador; motor de barreira e impressora dedicada não integram o protótipo.',
234: 'O protótipo físico está montado para A-01, A-02 e A-03, com um ESP32 WROOM DevKit de 30 pinos e um AJ-SR04M de sonda separada por vaga. Na sessão de bancada de 12 de dezembro de 2026, A-01 e A-03 enviaram leituras reais de presença e ausência, recebidas pelo servidor e apresentadas na interface. A-02 permanece com falha de conexão, sem validação de sua leitura no sistema. Esse resultado demonstra operação parcial da bancada e integração de telemetria; não comprova operação simultânea dos três nós ou o fluxo físico completo com OCR. O firmware usa identificador exclusivo por vaga, e a webcam conecta-se ao computador. A Tabela 1 registra a pinagem e o limiar configurados.',
254: 'Cada nó utiliza GPIO 5 para TRIG, GPIO 18 para ECHO e GND comum. A montagem informada é alimentada por cabo USB e não inclui resistores externos; o pino de alimentação do AJ-SR04M foi ligado ao barramento positivo da protoboard, sem registro de medição de sua tensão ou do ECHO. Alimentar a placa por USB não comprova que esse sinal esteja limitado a 3,3 V: o nível depende da alimentação e do circuito do módulo. A compatibilidade da ligação direta ao ESP32 não foi caracterizada instrumentalmente e constitui limitação elétrica, à luz das condições de entrada publicadas pela Espressif Systems (2026). O firmware usa limiar de 60 cm, cinco leituras concordantes em ciclos nominais de 200 ms e atualização a cada mudança, reconexão e 15 s. Falta persistente de eco informa error; Last Will informa desconexão e 45 s sem mensagem tornam a vaga indisponível. Falhas suspendem contagens e preservam vínculos; a recuperação inicia novo intervalo completo. Mensagens retidas não autorizam alocação. Não há calibração automática.',
256: 'O fluxo implementado compreende entrada, ticket com prazo e QR, reserva, presença, identificação, confirmação do titular, eventual realocação ou fila, saída e vacância. Uma placa de outro ticket ativo revincula o ocupante e realoca o titular prejudicado; uma placa diferente sem ticket mantém a ocupação e também permite realocação. Sem identificar o titular, presença não encerra seu prazo, e leitura tardia não reativa ticket expirado. Com câmera fixa em A-02, a identificação visual limita-se a esse ponto. A falha atual desse nó impede afirmar validação física integrada do conflito; os respectivos contratos foram exercitados por entradas controladas em testes automatizados.',
259: 'A execução de testes/verificar-integracao.mjs em 12 de dezembro de 2026 aprovou os nove cenários da Tabela 2 e suas 141 asserções. A contagem é produzida pelo contador result.assertions: check() confere status HTTP e valores esperados, e uma asserção explícita verifica a entrega do evento por Socket.IO. A discriminação por cenário inclui seu reset inicial; a soma 9 + 8 + 14 + 13 + 9 + 12 + 12 + 53 + 10 = 140 é acrescida de uma verificação HTTP de limpeza final, resultando em 141. O cenário de lotação tem mais asserções porque inclui 36 emissões de ticket. Asserções repetidas de status e preparação não equivalem a casos independentes nem a 141 medições físicas. O relatório eletrônico registra nomes, contagens, data, API, broker e espera utilizados.',
260: 'Tabela 2. Rastreabilidade dos nove cenários e das 141 asserções da regressão.',
285: 'Fonte: Elaborado pelos autores a partir da execução de testes/verificar-integracao.mjs em 12 dez. 2026. Nota: cada cenário inclui uma verificação de reset inicial; a limpeza final é discriminada separadamente.',
287: 'As regras implementadas e os resultados da regressão possuem as seguintes condições de interpretação:',
294: 'A contribuição está na associação de vaga a ticket, na correlação entre presença e identidade e no tratamento do conflito por realocação e fila. A regressão confirma os resultados esperados para as entradas programadas. A evidência física adicional mostra comunicação de dois nós, mas não mede acurácia do sensoriamento, eficiência do deslocamento ou desempenho comercial. A falha de A-02 e a cobertura visual limitada permanecem relevantes para interpretar o alcance do protótipo.',
325: 'Uma placa associável a uma pessoa natural identificada ou identificável deve ser tratada como dado pessoal, conforme a definição do art. 5º, inciso I, da Lei nº 13.709/2018 (Brasil, 2018). O vínculo entre placa, ticket e histórico exige finalidade definida e controle de acesso; uma placa fictícia de bancada não representa, por si, coleta de dados de um usuário real. O Quadro 7 resume os princípios considerados no projeto.',
326: 'Quadro 7. Princípios de proteção de dados considerados no sistema.',
345: '4.6 AMEAÇAS À VALIDADE E À VIABILIDADE',
346: 'As evidências permitem avaliar regras e integração de software, mas sua interpretação está sujeita às seguintes ameaças:',
347: 'a) validade interna: temporizadores acelerados e entradas sintéticas favorecem repetibilidade, mas não reproduzem latência, perda de mensagens, instabilidade elétrica ou erros de OCR nas condições reais. O banco isolado evita interferência nos dados operacionais; não elimina defeitos fora dos caminhos exercitados;',
348: 'b) validade externa: a bancada tem três identificadores, com operação observada em A-01 e A-03 e falha de conexão em A-02. A simulação de 36 vagas não demonstra capacidade física nessa escala. Uma webcam fixa não comprova identificação simultânea em todas as vagas; iluminação, posição e legibilidade condicionam a cobertura;',
349: 'c) validade de construto: as 141 asserções incluem estados HTTP, resets, estados de domínio e um evento de rede, sem representar 141 veículos, ensaios independentes ou medidas de precisão. Cartões e alvos de bancada não reproduzem veículos em estacionamento real. As métricas de simulação não medem redução efetiva do tempo de procura;',
350: 'd) validade das conclusões: nove cenários cobrem situações selecionadas, sem estimativa estatística de confiabilidade, cobertura total de código ou comparação controlada com outros sistemas. A prioridade é ordinal, sem localização ou cálculo de rota. A interação durante a condução continua sendo risco humano, mitigado pelo procedimento de consulta antes de dirigir e pelo apoio operacional;',
351: 'e) identificação incompleta: presença e identidade são independentes. Sem placa reconhecida, não se confirma o primeiro estacionamento do titular e o prazo pode expirar, conservando a ocupação física. Uma placa diferente sem ticket permite realocação, mas não cria automaticamente ticket para esse ocupante. Não há bloqueio físico que impeça outro veículo de ocupar a vaga;',
352: 'f) viabilidade elétrica e mecânica: o modelo foi identificado como AJ-SR04M, mas não foram fornecidas medições do barramento positivo ou do sinal ECHO. A ausência de resistores na montagem não comprova adequação elétrica. Mau contato de GND ou do ESP32 foi observado durante a bancada, evidenciando sensibilidade dos encaixes. Não há ensaio de durabilidade, certificação ou caracterização de faixa útil e acurácia das unidades;',
353: 'g) viabilidade operacional e segurança: Wi-Fi, alimentação e computador central são pontos de dependência; falhas retiram vagas da oferta. SQLite recupera vínculos, prazos e tokens, mas a instância única não oferece redundância. Sessão/chave limita operação e token limita acesso ao ticket, inclusive no Socket.IO; o QR é compartilhável. Não há TLS, gestão de contas e perfis ou push em segundo plano. A utilização pressupõe rede privada, preparação prévia das dependências e procedimento de consulta seguro.',
356: 'Foi desenvolvido um protótipo de alocação dinâmica com arquitetura cliente-servidor em camadas, sensoriamento ESP32/AJ-SR04M por MQTT, identificação por câmera/OCR via HTTP, interfaces em tempo real e persistência SQLite. A bancada montada apresentou comunicação real de A-01 e A-03; A-02 permanece com falha de conexão. Leitura ausente, erro ou desconexão não tornam a vaga livre: a oferta depende de informação válida e recente, preservando-se histórico e vínculos. Atribuição ordinal, reserva de 120 s, correlação entre presença e identidade, realocação e fila estão implementadas. O acompanhamento individual utiliza QR e token, com consulta antes da condução ou após estacionar em local seguro.',
357: 'A verificação computacional executou nove cenários e aprovou 141 asserções: 9, 8, 14, 13, 9, 12, 12, 53 e 10 nos cenários, somando 140, e uma na limpeza final. A Tabela 2 e o relatório do script testes/verificar-integracao.mjs identificam sua origem. Esses resultados sustentam os comportamentos programados de alocação, validação, confirmação, identificação, realocação, fila e liberação, sem equivaler a acurácia física ou cobertura exaustiva. Permanecem delimitadas a conexão de A-02, a caracterização elétrica sem medição do ECHO, a cobertura visual e a avaliação com usuários. A contribuição demonstrada é a integração rastreável de regras, contratos e observabilidade; a prontidão comercial e benefícios quantitativos em campo não foram comprovados.',
}

# Atualização das referências cruzadas após inserir o quadro de requisitos.
updates[182] = before[182].replace('Quadro 3', 'Quadro 4')

# A falha observada foi aproveitada como caso demonstrativo de indisponibilidade.
# Não atribuir defeito físico comprovado ou indução deliberada que não foram registrados.
updates[29] = updates[29].replace('enquanto A-02 permanece com falha de conexão.', 'e a indisponibilidade de conexão de A-02 foi aproveitada como caso demonstrativo de falha de nó, excluído de novas ofertas.')
updates[34] = updates[34].replace('whereas A-02 still has a connection failure.', 'and the observed A-02 connection failure was used as a node-unavailability case, excluded from new allocations.')
updates[39] = updates[39].replace('mientras A-02 mantiene una falla de conexión.', 'y la falla de conexión observada en A-02 se aprovechó como caso demostrativo de nodo no disponible, excluido de nuevas asignaciones.')
updates[141] = updates[141].replace('A-02 ainda apresenta falha de conexão.', 'a falha de conexão de A-02 foi aproveitada como caso demonstrativo da resposta à indisponibilidade de um nó.')
updates[234] = updates[234].replace('A-02 permanece com falha de conexão, sem validação de sua leitura no sistema.', 'A indisponibilidade de A-02, decorrente da falha de conexão observada, foi aproveitada como caso demonstrativo de nó sem comunicação. O sistema manteve essa vaga sinalizada como sem leitura válida e excluída das opções de reserva, preservando cadastro e histórico. O caso representa o efeito operacional de um sensor/ESP32 indisponível; a causa física da falha não foi diagnosticada.')
updates[256] = updates[256].replace('A falha atual desse nó impede afirmar validação física integrada do conflito;', 'O uso de A-02 como nó indisponível demonstra a exclusão conservadora dessa vaga, mas não valida fisicamente o conflito com OCR nesse ponto;')
updates[294] = updates[294].replace('A falha de A-02 e a cobertura visual limitada permanecem relevantes para interpretar o alcance do protótipo.', 'O caso de indisponibilidade de A-02 evidencia a retirada de uma vaga sem telemetria da oferta; não substitui o ensaio de conflito com identidade e cobertura visual.')
updates[348] = updates[348].replace('e falha de conexão em A-02.', 'e indisponibilidade de conexão em A-02, aproveitada como caso de falha de nó. Esse caso não isola defeito do sensor, do ESP32 ou da rede.')
updates[356] = updates[356].replace('A-02 permanece com falha de conexão.', 'A falha de conexão observada em A-02 foi aproveitada como caso demonstrativo: o sistema indicou ausência de leitura válida e não ofertou a vaga, mantendo seu cadastro e histórico.')
updates[357] = updates[357].replace('Permanecem delimitadas a conexão de A-02, a caracterização elétrica sem medição do ECHO, a cobertura visual e a avaliação com usuários.', 'O caso A-02 demonstra resposta conservadora à falta de comunicação, sem comprovar diagnóstico de defeito físico. A operação válida simultânea dos três nós, a ausência de caracterização elétrica instrumental, a cobertura visual e a avaliação com usuários delimitam a generalização dos resultados.')

def set_text(p, value):
    nodes = list(p.getElementsByTagName('w:t'))
    old = text(p)
    if not nodes:
        run = dom.createElement('w:r')
        node = dom.createElement('w:t')
        run.appendChild(node); p.appendChild(run); nodes = [node]
    owners = [j for j, n in enumerate(nodes) for _ in range(len(text_of_t(n)))]
    chunks = [''] * len(nodes)
    if not owners:
        chunks[0] = value
    else:
        for tag, a, b, c, d in SequenceMatcher(None, old, value, autojunk=False).get_opcodes():
            if tag == 'equal':
                for k in range(a, b): chunks[owners[k]] += old[k]
            elif tag in ('replace', 'insert'):
                chunks[owners[a] if a < len(owners) else owners[-1]] += value[c:d]
    for node, chunk in zip(nodes, chunks):
        while node.firstChild: node.removeChild(node.firstChild)
        node.appendChild(dom.createTextNode(chunk))
        if chunk and (chunk[0].isspace() or chunk[-1].isspace()):
            node.setAttribute('xml:space', 'preserve')
    assert text(p) == value

def text_of_t(node):
    return ''.join(n.data for n in node.childNodes if n.nodeType == n.TEXT_NODE)

for i, value in updates.items(): set_text(paras[i], value)

def new_p(template, value):
    p = template.cloneNode(True)
    set_text(p, value)
    return p

def insert_after(anchor, nodes):
    for node in nodes:
        anchor.parentNode.insertBefore(node, anchor.nextSibling)
        anchor = node

international = 'No referencial internacional, Geng e Cassandras (2013), da Boston University, propõem alocação e reservas com otimização por programação inteira mista. O presente protótipo adota prioridade ordinal e tratamento de conflitos por identificação, sem implementar aquele otimizador ou reivindicar equivalência de desempenho. Shoup (2006), da University of California, Los Angeles, fundamenta o problema de circulação à procura de vaga; seu estudo não valida os resultados locais desta implementação.'
commercial = 'Como referência comercial, o Park Assist M5, da TKH Security, utiliza câmeras para monitorar vagas, indicadores luminosos e reconhecimento de placas, com plataforma de gestão e localização do veículo (TKH Security, [s. d.]). Isso evidencia que detecção visual, orientação e identificação já existem no mercado. A comparação aqui é documental: o protótipo acadêmico prioriza sensoriamento ultrassônico separado da identidade, execução local e rastreabilidade das regras. Não foram ensaiados o produto comercial, seu custo total ou sua superioridade relativa.'
insert_after(paras[80], [new_p(paras[80], international), new_p(paras[80], commercial)])

requirements = [
('RF01', 'Emitir ticket e atribuir a vaga saudável livre de menor ordem; manter reserva de 120 s desde a emissão, sem renovar o prazo por repetição.'),
('RF02', 'Receber placa válida na entrada por OCR ou cadastro operacional; recuperar o ticket ativo de uma placa já cadastrada.'),
('RF03', 'Receber presença/ausência por sensor dedicado; sem eco, erro ou comunicação recente, indicar leitura inválida e excluir a vaga de novas ofertas.'),
('RF04', 'Confirmar presença após 10 s no modo físico, distinguindo ocupação medida de identificação do titular.'),
('RF05', 'Descartar presença transitória antes da confirmação e registrar o falso positivo operacional.'),
('RF06', 'Correlacionar placa, ticket e vaga; exigir presença e identidade para confirmar o primeiro estacionamento do titular no modo físico.'),
('RF07', 'Realocar o titular prejudicado por outro ocupante para a vaga disponível de menor ordem, preservando o prazo original.'),
('RF08', 'Manter FIFO de titulares prejudicados quando não houver alternativa; não criar fila geral para novas entradas com pátio lotado.'),
('RF09', 'Permitir acompanhamento individual por QR Code e token, com vaga, prazo, duração, histórico e avisos de atualização.'),
('RF10', 'Reofertar vaga após 120 s de vacância válida contínua; suspender contagens em falha e reiniciar intervalo completo na recuperação.'),
('RF11', 'Persistir estado, tickets, fila, eventos e telemetria em SQLite, com recuperação e backup consistente.'),
('RNF01', 'Distribuir atualizações por Socket.IO e recuperar o estado na reconexão; não fixar latência máxima sem medição.'),
('RNF02', 'Realizar atribuição e persistência em transação na instância única, evitando dupla reserva nos caminhos implementados.'),
('RNF03', 'Parametrizar confirmação, vacância, reserva e validade da telemetria, separando valores físicos dos de teste.'),
('RNF04', 'Manter detecção de presença independente da câmera; falha de identificação não deve converter presença em ausência.'),
('RNF05', 'Operar em rede local após preparar dependências e modelos, sem serviço externo obrigatório para OCR, broker ou banco.'),
('RNF06', 'Conectar nós aos identificadores já cadastrados por configuração; exigir configuração do pátio para acrescentar novas vagas.'),
('RNF07', 'Oferecer interfaces em navegador com temas claro/escuro e controle separado de operação e ticket; orientar consulta antes de dirigir ou após estacionar com segurança.'),
]

def table_from(template, rows):
    table = template.cloneNode(True)
    originals = [n for n in table.childNodes if n.nodeName == 'w:tr']
    header, body = originals[0], originals[1]
    for row in originals: table.removeChild(row)
    for i, values in enumerate(rows):
        row = (header if i == 0 else body).cloneNode(True)
        cells = [n for n in row.childNodes if n.nodeName == 'w:tc']
        assert len(cells) == len(values)
        for cell, value in zip(cells, values):
            ps = list(cell.getElementsByTagName('w:p'))
            set_text(ps[0], str(value))
            for extra in ps[1:]: extra.parentNode.removeChild(extra)
            if i > 0:
                for keep in list(ps[0].getElementsByTagName('w:keepNext')):
                    keep.parentNode.removeChild(keep)
        # Título repetido em páginas seguintes, sem manter a tabela inteira junta.
        if i == 0:
            props = next((n for n in row.childNodes if n.nodeName == 'w:trPr'), None)
            if props is None:
                props = dom.createElement('w:trPr'); row.insertBefore(props, row.firstChild)
            if not props.getElementsByTagName('w:tblHeader'): props.appendChild(dom.createElement('w:tblHeader'))
        table.appendChild(row)
    return table

tables = list(dom.getElementsByTagName('w:tbl'))
assert len(tables) == 9
req_table = table_from(tables[1], [('Código/tipo', 'Requisito e condição observável')] + requirements)
insert_after(paras[144], [new_p(paras[148], 'Quadro 2. Requisitos funcionais e não funcionais do protótipo.'), req_table, new_p(paras[167], 'Fonte: Elaborado pelos autores a partir das regras e dos contratos implementados.')])
set_text(paras[148], before[148].replace('Quadro 2', 'Quadro 3'))

scenarios = [
('1. Alocação ordinal e idempotência', '9', 'RF01–RF02; RNF02', 'A-01 e A-02 na ordem; placa repetida recupera ticket.'),
('2. Validação HTTP', '8', 'RF02–RF03', 'Placa, vaga e estado inválidos são rejeitados sem criar ticket.'),
('3. Reserva e falso positivo', '14', 'RF01; RF04–RF05', 'Ausência preserva reserva; presença breve é descartada.'),
('4. Placa anterior ao sensor', '13', 'RF06–RF07; RF09; RNF01', 'Conflito realoca; Socket.IO entrega atualização ao ticket observado.'),
('5. Placa durante confirmação', '9', 'RF04; RF06–RF07', 'Identificação recebida na janela reorganiza os vínculos.'),
('6. Placa posterior à ocupação', '12', 'RF06–RF07', 'Reavaliação de ocupação corrige a atribuição.'),
('7. Saída, vacância e reoferta', '12', 'RF10', 'Saída inicia cooldown e o intervalo completo permite nova oferta.'),
('8. Lotação e FIFO', '53', 'RF01; RF07–RF08; RF10', '36 emissões; entrada excedente recusada; titular aguardando recebe liberação.'),
('9. MQTT e payloads', '10', 'RF03; RF06; RF10', 'Cliente MQTT externo; descarte de payload inválido e ciclo de estado.'),
('Limpeza final (fora dos nove cenários)', '1', 'Preparação/encerramento', 'Status HTTP do reset final.'),
('Total', '141', '140 nos cenários + 1 final', 'Aprovação dos resultados esperados para as entradas programadas.'),
]
# A segunda coluna já é a mais larga no modelo: conservar suas larguras e
# colocar nela as descrições, evitando comprimir texto na última coluna.
scenario_table = table_from(tables[6], [('Cenário', 'Comportamento verificado', 'Asserções', 'Requisitos')] + [(row[0], row[3], row[1], row[2]) for row in scenarios])
# Localizar a tabela por seu primeiro parágrafo, sem depender da nova tabela inserida.
old_scenario = paras[261].parentNode
while old_scenario.nodeName != 'w:tbl': old_scenario = old_scenario.parentNode
old_scenario.parentNode.replaceChild(scenario_table, old_scenario)

supplemental = 'Como evidência complementar, testes/verificar-hardware.mjs aprovou 46 asserções de contratos físicos com clientes sintéticos; testes/verificar-reserva-acesso.mjs, 33 sobre prazo, identidade, recuperação e isolamento; testes/ticket-qr-alertas.mjs, 15 sobre QR e alertas; e testes/verificar-tempo-real-browser.mjs, 16 sobre atualização no navegador. São 110 verificações adicionais, separadas das 141 da regressão principal. A soma de 251 verificações nessas cinco suítes é uma contagem de asserções, não uma estimativa de confiabilidade. As últimas mudanças incluem recuperação de registros recentes e indicação imediata da leitura medida, preservando as janelas de confirmação e vacância.'
insert_after(paras[259], [new_p(paras[259], supplemental)])

driving = 'O acompanhamento não pressupõe manusear o telefone em movimento. O art. 252 do Código de Trânsito Brasileiro enquadra segurar ou manusear celular ao dirigir como infração gravíssima; essa conduta não é automaticamente classificada como crime pelo dispositivo (Brasil, 1997). O procedimento de uso consiste em consultar e, se desejado, imprimir o ticket antes de iniciar o deslocamento; durante a condução, manter a atenção na via. Se houver realocação, a consulta deve ocorrer após estacionar em local seguro e permitido, ou ser feita por passageiro, sem distrair o condutor. O operador pode orientar o motorista a partir do painel. Avisos sonoros, quando habilitados, são complementares e não autorizam manuseio ou uso de fones. O protótipo não detecta movimento nem bloqueia tecnicamente o celular; a segurança depende também do procedimento operacional.'
insert_after(paras[343], [new_p(paras[343], driving)])

ai_heading = new_p(paras[345], '4.7 DECLARAÇÃO DE USO DE INTELIGÊNCIA ARTIFICIAL')
ai = 'Foram utilizados ChatGPT/Codex, da OpenAI, como apoio à organização e revisão de texto, revisão linguística, comparação entre documentação e código e elaboração ou revisão de código e instrumentos de teste. O uso foi assistivo: referências foram consultadas em suas fontes e os números de asserções foram obtidos por execução dos scripts, sem gerar observações físicas, participantes ou medições inexistentes. A ferramenta não figura como autora e não substitui a responsabilidade dos autores pela conferência do manuscrito, das fontes, da interpretação dos resultados e pela aprovação da versão submetida. Separadamente, EasyOCR é componente de reconhecimento de caracteres do sistema, distinto do auxílio de IA à redação.'
insert_after(paras[353], [ai_heading, new_p(paras[353], ai)])

# Referências: retirar fontes que deixaram de ser citadas e incluir as fontes primárias consultadas.
remove_refs = {360, 361, 363, 366, 369, 374, 375}
# O simulador não usa uma duração setorial externa como validação.
set_text(paras[228], 'O gerador auxiliar representa chegadas, deslocamento, ocupação e saída, reutilizando regras do servidor. Os intervalos entre chegadas são exponenciais, com médias de 5,5 s (Calmo), 2,8 s (Normal) e 1,3 s (Horário de pico); chegadas com o pátio lotado são recusadas. O deslocamento dura de 3 a 8 s. A permanência é amostrada em 40–90 s para 65% das visitas, 90–180 s para 25% e 180–300 s para 10%, com média de 100 s. Esses valores foram escolhidos para exercitar o fluxo em tempo reduzido, sem calibração por dados de campo. /demo apresenta o roteiro integrado. Indicadores e durações desse ambiente não são medições de um estacionamento real.')
new_refs = [
'BRASIL. Lei nº 9.503, de 23 de setembro de 1997. Institui o Código de Trânsito Brasileiro. Art. 252, texto compilado. Brasília, DF: Presidência da República, 1997. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm. Acesso em: 12 dez. 2026.',
'ESPRESSIF SYSTEMS. ESP32-WROOM-32 datasheet. Versão 3.8. [S. l.]: Espressif Systems, 2026. Seção 5: Electrical characteristics. Disponível em: https://documentation.espressif.com/esp32-wroom-32_datasheet_en.pdf. Acesso em: 12 dez. 2026.',
'GENG, Y.; CASSANDRAS, C. G. New “Smart Parking” System Based on Resource Allocation and Reservations. IEEE Transactions on Intelligent Transportation Systems, v. 14, n. 3, p. 1129–1139, 2013. DOI: 10.1109/TITS.2013.2252428. Disponível em: https://people.bu.edu/cgc/Published/TITSprint_09_13.pdf. Acesso em: 12 dez. 2026.',
'SHOUP, D. C. Cruising for parking. Transport Policy, v. 13, n. 6, p. 479–486, 2006. DOI: 10.1016/j.tranpol.2006.05.005. Disponível em: https://escholarship.org/uc/item/55s7079f. Acesso em: 12 dez. 2026.',
'SOMMERVILLE, I. Software engineering. 10. ed. Boston: Pearson, 2016. Disponível em: https://www.pearson.com/en-us/subject-catalog/p/software-engineering/P200000003258. Acesso em: 12 dez. 2026.',
'TKH SECURITY. Park Assist: parking guidance solutions. [S. l.]: TKH Security, [s. d.]. Disponível em: https://tkhsecurity.com/park-assist-solutions/. Acesso em: 12 dez. 2026.',
]
reference_nodes = [paras[i] for i in range(359, 376) if i not in remove_refs]
reference_nodes += [new_p(paras[359], value) for value in new_refs]
for i in range(359, 376): paras[i].parentNode.removeChild(paras[i])
for node in sorted(reference_nodes, key=lambda n: text(n).casefold()):
    paras[358].parentNode.appendChild(node)
# sectPr precisa continuar como último elemento do corpo.
body = dom.getElementsByTagName('w:body')[0]
sections = [n for n in body.childNodes if n.nodeName == 'w:sectPr']
for section in sections: body.appendChild(section)

modified = dom.toxml(encoding='UTF-8')
full = '\n'.join(text(p) for p in dom.getElementsByTagName('w:p'))
assert not re.search(r'\bDSR\b|design\s+science|Hevner', full, re.I)
assert not re.search(r'\b(multas?|cobranças?|pagamentos?)\b', full, re.I)
assert len(dom.getElementsByTagName('w:tbl')) == 10
assert [text(p) for p in dom.getElementsByTagName('w:p')][:28] == before[:28]
for prop in ['w:sectPr', 'w:tblPr', 'w:tblGrid']:
    if prop == 'w:sectPr':
        assert [n.toxml() for n in minidom.parseString(original_xml).getElementsByTagName(prop)] == [n.toxml() for n in dom.getElementsByTagName(prop)]
for index, p in enumerate(paras):
    # Propriedades dos parágrafos originais preservados, inclusive capa e autoria.
    original_p = minidom.parseString(original_xml).getElementsByTagName('w:p')[index] if index < 28 else None
    if original_p is not None:
        assert [n.toxml() for n in p.getElementsByTagName('w:pPr')] == [n.toxml() for n in original_p.getElementsByTagName('w:pPr')]

output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(base) as source, ZipFile(output, 'w') as target:
    for item in source.infolist():
        target.writestr(item, modified if item.filename == 'word/document.xml' else source.read(item))
with ZipFile(base) as source, ZipFile(output) as target:
    changed = [name for name in source.namelist() if source.read(name) != target.read(name)]
    assert changed == ['word/document.xml']
    assert target.testzip() is None

# Espelho Markdown com a mesma ordem e o mesmo texto do Word.
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
tree = ET.fromstring(modified)
def element_text(node):
    pieces = []
    for child in node.iter():
        if child.tag == W + 't': pieces.append(child.text or '')
        elif child.tag == W + 'br': pieces.append('\n')
        elif child.tag == W + 'tab': pieces.append(' ')
    return ''.join(pieces)
parts = ['# Smart Parking — texto acadêmico sincronizado', 'Fonte: [artigo](Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx). Revisão para a banca em 12 de dezembro de 2026.']
for child in tree.find(W + 'body'):
    if child.tag == W + 'p':
        value = element_text(child).strip()
        if value:
            heading = re.match(r'^[1-5](?:\.\d+){0,2}\s', value) or value in ['RESUMO', 'ABSTRACT', 'Resumen', 'REFERÊNCIAS']
            parts.append(('## ' if heading else '') + value.replace('\n', '  \n'))
    elif child.tag == W + 'tbl':
        rows = [[element_text(c).strip().replace('|', '\\|').replace('\n', '<br>') for c in row.findall(W + 'tc')] for row in child.findall(W + 'tr')]
        if rows:
            lines = ['| ' + ' | '.join(row) + ' |' for row in rows]
            lines.insert(1, '| ' + ' | '.join(['---'] * len(rows[0])) + ' |')
            parts.append('\n'.join(lines))
output.with_name('MONOGRAFIA.md').write_text('\n\n'.join(parts) + '\n', encoding='utf-8')
evidence.mkdir(parents=True, exist_ok=True)
(evidence / 'texto-revisado.txt').write_text(full, encoding='utf-8')
summary = {'base': str(base), 'output': str(output), 'partesAlteradas': changed, 'tabelas': 10, 'quadrosRequisitos': len(requirements), 'referencias': len(reference_nodes), 'capaAutoriaPreservadas': True, 'estilosCabecalhosRodapesSecoesPreservados': True, 'dsrRemovida': True, 'assercoesRegressao': 141, 'cenariosRegressao': 9, 'operacaoFisicaObservada': ['A-01', 'A-03'], 'pendenciaConexao': 'A-02', 'echoMedido': False}
(evidence / 'validacao-artigo.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(summary, ensure_ascii=True))
