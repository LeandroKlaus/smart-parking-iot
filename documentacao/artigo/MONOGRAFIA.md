# Smart Parking — texto acadêmico sincronizado

Fonte: [artigo](Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx). Revisão de figuras e quadros em 13 de dezembro de 2026.

SISTEMA DE ALOCAÇÃO DINÂMICA DE VAGAS DE ESTACIONAMENTO VIA IOT COM REALOCAÇÃO EM TEMPO REAL

DYNAMIC PARKING SPACE ALLOCATION SYSTEM VIA IOT WITH REAL-TIME REALLOCATION

SISTEMA DE ASIGNACIÓN DINÁMICA DE PLAZAS DE ESTACIONAMIENTO VÍA IOT CON REASIGNACIÓN EN TIEMPO REAL

Leandro Klaus Santos Lima

Discente do Curso de Engenharia da Computação

Instituição: Centro Universitário do Norte (UNINORTE), Campus Djalma Batista

E-mail: leklaussl@gmail.com

Paulo Ygor Andrade Oliveira

Discente do Curso de Engenharia da Computação

Instituição: Centro Universitário do Norte (UNINORTE), Campus Djalma Batista

E-mail: pauloand4000@gmail.com

Yanne Portela Osório

Discente do Curso de Engenharia da Computação

Instituição: Centro Universitário do Norte (UNINORTE), Campus Djalma Batista

E-mail: yanneportelao@gmail.com

Márcia Priscila Pimentel da Silva

Orientador(a), Especialista em docência do ensino superior e projetos multiplataforma

Instituição: Centro Universitário do Norte (UNINORTE), Campus Djalma Batista

E-mail: marciaprof2023@gmail.com

## RESUMO

Informar disponibilidade não assegura que uma vaga permaneça livre durante o deslocamento do motorista. Este trabalho apresenta um sistema de alocação dinâmica baseado em Internet das Coisas, desenvolvido por pesquisa aplicada, prototipação incremental e verificação funcional. A arquitetura cliente-servidor organiza percepção, comunicação, processamento e aplicação, integrando ESP32, sensores AJ-SR04M, MQTT, identificação por câmera e OCR, interfaces web com Socket.IO e persistência SQLite. A bancada está montada para três vagas; A-01 e A-03 transmitiram leituras reais ao software, e a indisponibilidade de conexão de A-02 foi aproveitada como caso demonstrativo de falha de nó, excluído de novas ofertas. O servidor atribui a vaga disponível de menor ordem ao ticket, correlaciona presença e identidade e realoca o titular prejudicado por outro ocupante, com fila FIFO quando necessário. A reserva mantém prazo original de 120 segundos. Ausência de eco, falha ou perda de comunicação tornam a vaga indisponível para novas reservas, sem apagar seu histórico. O acompanhamento individual utiliza QR Code e token, com consulta antes de dirigir ou após estacionar em local seguro. A regressão computacional executou nove cenários e 141 asserções, discriminadas por cenário e limpeza final. Esses resultados verificam regras e contratos; não representam acurácia dos sensores, do OCR ou validação simultânea dos três nós. A contribuição consiste na integração rastreável entre sensoriamento, atribuição e tratamento de conflitos.

Palavras-chave: Internet das Coisas. Estacionamento inteligente. MQTT. Alocação de recursos em tempo real. Reconhecimento automático de placas.

## ABSTRACT

Reporting availability does not ensure that a parking space remains free while a driver approaches it. This work presents an Internet of Things-based dynamic parking allocation system developed through applied research, incremental prototyping and functional verification. Its client-server architecture separates sensing, communication, processing and application, combining ESP32 boards, AJ-SR04M sensors, MQTT, camera-based OCR, Socket.IO web interfaces and SQLite persistence. The physical setup is assembled for three spaces; A-01 and A-03 transmitted real readings to the software, and the observed A-02 connection failure was used as a node-unavailability case, excluded from new allocations. The server assigns the lowest-order available space to each ticket, correlates presence with identity and reallocates the affected driver when another vehicle occupies the assigned space, using a FIFO queue when required. Reservations retain their original 120-second deadline. Missing echoes, faults and communication loss make a space unavailable for new reservations without deleting its history. Individual tracking uses a QR Code and token and must be consulted before driving or after parking safely. Computational regression executed nine scenarios and 141 assertions, itemized by scenario and final cleanup. These results verify rules and contracts; they do not establish sensor or OCR accuracy or simultaneous validation of all three nodes. The contribution is a traceable integration of sensing, allocation and conflict handling.

Keywords: Internet of Things. Smart parking. MQTT. Real-time resource allocation. Automatic license plate recognition.

## Resumen

Informar disponibilidad no asegura que una plaza permanezca libre durante el desplazamiento del conductor. Este trabajo presenta un sistema de asignación dinámica basado en Internet de las Cosas, desarrollado mediante investigación aplicada, prototipado incremental y verificación funcional. La arquitectura cliente-servidor organiza percepción, comunicación, procesamiento y aplicación e integra ESP32, sensores AJ-SR04M, MQTT, identificación mediante cámara y OCR, interfaces web con Socket.IO y persistencia SQLite. La bancada está montada para tres plazas; A-01 y A-03 transmitieron lecturas reales al software, y la falla de conexión observada en A-02 se aprovechó como caso demostrativo de nodo no disponible, excluido de nuevas asignaciones. El servidor asigna al ticket la plaza disponible de menor orden, relaciona presencia e identidad y reasigna al conductor afectado por otro ocupante, con cola FIFO cuando es necesario. La reserva conserva su plazo original de 120 segundos. La ausencia de eco, las fallas y la pérdida de comunicación impiden nuevas reservas de la plaza sin borrar su historial. El seguimiento individual utiliza código QR y token y debe consultarse antes de conducir o después de estacionar en un lugar seguro. La regresión computacional ejecutó nueve escenarios y 141 aserciones, desglosadas por escenario y limpieza final. Estos resultados verifican reglas y contratos; no representan precisión de sensores u OCR ni validación simultánea de los tres nodos. La contribución consiste en integrar detección, asignación y tratamiento de conflictos de manera trazable.

Palabras clave: Internet de las Cosas. Estacionamiento inteligente. MQTT. Asignación de recursos en tiempo real. Reconocimiento automático de matrículas.

## 1 INTRODUÇÃO

A disponibilidade de estacionamento integra o problema da mobilidade urbana. Pereira et al. (2021) discutem mudanças no uso do transporte coletivo e individual no Brasil, oferecendo contexto para a demanda por infraestrutura urbana. Como referencial técnico do problema de procura, Shoup (2006) analisa a circulação de veículos em busca de vagas e suas relações com congestionamento e decisões dos motoristas. Seus resultados referem-se aos contextos investigados e não constituem uma medição de Manaus ou do estacionamento deste projeto.

O problema específico deste estudo é a diferença entre observar uma vaga livre e assegurar uma atribuição consistente até a chegada do veículo. Geng e Cassandras (2013) descrevem a competição por vagas indicada por sistemas de orientação e propõem alocação com reservas. Essa literatura fundamenta o tratamento da vaga como recurso compartilhado cujo estado muda durante o deslocamento. Não se pressupõe que informar disponibilidade, isoladamente, elimine conflitos entre usuários.

Sistemas de orientação podem divulgar disponibilidade por indicadores e interfaces digitais; soluções comerciais também incluem reconhecimento de placas e recursos de gestão. Portanto, não se caracteriza todo o mercado como passivo nem se reivindica a criação da reserva de estacionamento. Formula-se a questão de pesquisa: como integrar sensoriamento de presença, identificação independente e regras de atribuição para manter a indicação ao titular de um ticket quando outro veículo ocupa sua vaga, sem ofertar pontos com leitura inválida?

O sistema implementado atribui, na emissão do ticket, a vaga disponível de menor valor ordinal e fornece acompanhamento individual por QR Code e token. A reserva mantém prazo original de 120 s. Presença por ESP32/MQTT e identificação por câmera/HTTP cumprem responsabilidades distintas: a primeira informa ocupação, e a segunda permite correlacionar o ocupante com o ticket. Diante de conflito identificado, o titular prejudicado recebe outra vaga ou aguarda em fila, respeitado o prazo original enquanto não estacionou. A bancada física foi montada e houve comunicação real de A-01 e A-03; a regressão em ambiente separado verifica situações que não foram reproduzidas integralmente com as peças.

A justificativa técnica é manter consistentes a atribuição de vaga, a presença observada e a identidade informada. No plano operacional, o sistema torna explícitos o conflito, a realocação e a indisponibilidade por falha, em vez de converter ausência de informação em disponibilidade. A contribuição é a implementação integrada dessas responsabilidades em um protótipo local e sua verificação rastreável. Redução do tempo de procura, benefícios ambientais e aceitação pelos motoristas são hipóteses de aplicação, sem efeito quantitativo demonstrado pelos ensaios apresentados.

## 1.1 Objetivos

O objetivo geral é desenvolver e verificar um protótipo de alocação dinâmica de vagas baseado em Internet das Coisas, com sensoriamento e identificação veicular independentes, atribuição por ordem ordinal e tratamento de conflitos. São objetivos específicos:

a) modelar o pátio e implementar a seleção da vaga disponível de menor valor ordinal, vinculando-a a um ticket com prazo de reserva;

b) integrar três identificadores de vaga a nós ESP32 com sensores AJ-SR04M, documentando pinagem, alimentação, comunicação MQTT e limites da montagem física efetivamente observada;

c) implementar uma estratégia de confirmação temporizada de ocupação que distinga a ocupação efetiva de leituras espúrias geradas por manobra ou passagem de pedestre;

d) integrar a identificação veicular por leitura automática de placas ao ciclo de confirmação de ocupação, de modo a determinar qual cliente ocupa cada vaga;

e) implementar a realocação automática em tempo real, incluindo fila de espera para a situação de pátio lotado;

f) desenvolver interfaces web para operação, entrada e acompanhamento individual por QR Code e token, com avisos de realocação, contagens, atualização por WebSocket e persistência dos eventos;

g) verificar contratos, falhas de leitura, expiração de reservas, recuperação e isolamento dos tickets, distinguindo evidência física de resultados automatizados;

## 2 REFERENCIAL TEÓRICO

## 2.1 Internet das Coisas aplicada a estacionamentos

Internet das Coisas designa a interconexão de dispositivos físicos dotados de capacidade de sensoriamento, processamento e comunicação em rede. Em estacionamentos, a aplicação típica consiste em associar a cada vaga um sensor de presença cujo estado é transmitido a um sistema central, formando uma representação digital do pátio atualizada continuamente. A arquitetura adotada neste trabalho segue a divisão em camadas usual nesse domínio: camada de percepção (sensores e microcontroladores na vaga), camada de rede (protocolo de mensageria), camada de processamento (regras de negócio e persistência) e camada de aplicação (interfaces do operador e do motorista).

## 2.2 Sensoriamento de presença por ultrassom

O sensor identificado para a bancada é o AJ-SR04M, com sonda separada e pinos 5V, TRIG/RX, ECHO/TX e GND. O manual descreve alimentação de 3–5,5 V, zona cega de 20 cm e modos selecionados por R19; o modo comum de pulso corresponde à seleção aberta (AJ-SR04M [...], [s. d.]). A implementação utiliza TRIG/ECHO, não o modo serial. A revisão e a configuração efetiva dos módulos devem corresponder a essa interface. A distância mínima e os níveis elétricos condicionam a montagem; os parâmetros documentais não constituem medição das unidades adquiridas.

O ultrassom fornece distância a partir do tempo de propagação do sinal e dispensa iluminação para produzir essa medida. Geometria do alvo, posicionamento, materiais absorventes e zona cega podem impedir um retorno utilizável; uma leitura ausente não demonstra vaga vazia. Neste protótipo, o sensor informa presença e a câmera fornece identidade. Nascimento Junior et al. (2020) utilizam efeito Hall, mostrando que diferentes tecnologias podem cumprir a função de detecção sem alterar a necessidade de validar os dados recebidos.

## 2.3 Protocolos de comunicação: MQTT e WebSocket

MQTT adota publicação/assinatura e é padronizado pela OASIS (2014). Os ESP32 publicam em tópicos exclusivos por vaga; o broker Aedes distribui as mensagens ao servidor, desacoplando produtor e consumidor. Os dispositivos compartilham a rede local, mas utilizam identificadores de cliente distintos. A conexão de um nó a uma vaga já cadastrada não exige alterar a regra central; ampliar o pátio exige configurar seus identificadores. Embora o protocolo ofereça retenção de mensagens, o modo físico rejeita mensagens retidas como prova de leitura atual. O broker embarcado não restaura mensagens após reinício. Credenciais de acesso e atualização periódica não substituem criptografia ou garantia de entrega.

A atualização da interface do motorista, por sua vez, exige que o servidor comunique alterações de estado sem requisição prévia do cliente. O protocolo WebSocket, especificado pela RFC 6455 (Fette; Melnikov, 2011), estabelece um canal bidirecional e persistente sobre uma única conexão TCP, o que permite ao servidor enviar mensagens por iniciativa própria. Os dois protocolos são complementares, e não alternativos: o MQTT opera entre o campo e o servidor, e o WebSocket, entre o servidor e o navegador.

## 2.4 Reconhecimento automático de placas

O reconhecimento automático de placas (Automatic License Plate Recognition, ALPR) compreende etapas de localização e reconhecimento dos caracteres. Laroca et al. (2018) apresentam uma abordagem baseada em YOLO e mostram que os resultados dependem da base de imagens e das condições de captura. Esse trabalho é referência sobre a dificuldade da identificação visual; seu algoritmo e suas taxas não são resultados deste protótipo, que utiliza OpenCV e EasyOCR. Aqui, uma falha de OCR afeta a identificação, enquanto o sensor continua responsável pela presença. Essa separação não elimina a necessidade de reconhecer a placa para confirmar o primeiro estacionamento do titular ou identificar um conflito.

## 2.5 Modelagem estatística de chegadas

Gerlough e Huber (1975) apresentam modelos probabilísticos de fluxo de tráfego. O gerador auxiliar adota intervalos exponenciais entre chegadas, associados à hipótese de contagens de Poisson. Trata-se de uma escolha de modelagem para exercitar demanda variável, sem ajuste a amostras de um estacionamento real e sem afirmar que todas as chegadas veiculares obedecem a essa distribuição.

## 2.6 Trabalhos relacionados e lacuna de pesquisa

Castro et al. (2017), no I Workshop de Computação Urbana da Sociedade Brasileira de Computação, propõem um serviço de gerenciamento de vagas baseado em rede de sensores sem fio de baixo custo, no qual a vaga livre é identificada a partir de imagens obtidas por câmeras da cidade ou por um nó que captura instantâneos do estacionamento. Nascimento Junior et al. (2020) apresentam um sistema didático em plataforma Arduino integrado a sensores de efeito Hall para identificar a presença de veículo em cada vaga. Coelho et al. (2023) descrevem o sistema Vaga Fácil, com sensores ultrassônicos por vaga conectados a placas NodeMCU ESP8266, dados em base de tempo real e aplicativo móvel em Flutter que exibe as vagas disponíveis. O Quadro 1 compara esses trabalhos com a proposta deste estudo.

No referencial internacional, Geng e Cassandras (2013), da Boston University, propõem alocação e reservas com otimização por programação inteira mista. O presente protótipo adota prioridade ordinal e tratamento de conflitos por identificação, sem implementar aquele otimizador ou reivindicar equivalência de desempenho. Shoup (2006), da University of California, Los Angeles, fundamenta o problema de circulação à procura de vaga; seu estudo não valida os resultados locais desta implementação.

Como referência comercial, o Park Assist M5, da TKH Security, utiliza câmeras para monitorar vagas, indicadores luminosos e reconhecimento de placas, com plataforma de gestão e localização do veículo (TKH Security, [s. d.]). Isso evidencia que detecção visual, orientação e identificação já existem no mercado. A comparação aqui é documental: o protótipo acadêmico prioriza sensoriamento ultrassônico separado da identidade, execução local e rastreabilidade das regras. Não foram ensaiados o produto comercial, seu custo total ou sua superioridade relativa.

Quadro 1. Síntese comparativa dos trabalhos relacionados.

| Referência | Detecção / abordagem | Alocação e reserva | Conflito / identificação | Relação com o protótipo |
| --- | --- | --- | --- | --- |
| Castro et al. (2017) | Imagens; nós de sensores sem fio. | Divulgação de disponibilidade; vínculo ao ticket não descrito. | Reorganização de reservas e placa não descritas. | Referência nacional de monitoramento e acesso móvel. |
| Nascimento Junior et al. (2020) | Arduino e sensores de efeito Hall. | Detecção por vaga; atribuição ao titular não descrita. | Realocação com identificação por placa não descrita. | Alternativa de tecnologia de presença. |
| Coelho et al. (2023) | Ultrassom, ESP8266, Firebase e Flutter. | Exibição de vagas disponíveis. | Tratamento conjunto de ticket, identidade e realocação não descrito. | Comparação com integração embarcada e aplicativo. |
| Geng e Cassandras (2013) | Alocação dinâmica com programação inteira mista. | Atribui e reserva recursos com atualização das decisões. | Restrições evitam conflitos entre reservas no modelo proposto. | Referência internacional de alocação; este protótipo usa ordem ordinal, sem aquele otimizador. |
| Shoup (2006) | Modelo analítico da circulação à procura de vaga. | Não apresenta sistema de reserva por ticket. | Não se aplica à implementação de OCR ou de falha de nó. | Referencial internacional do problema de procura, sem comparação de funcionalidades de software. |
| TKH Security — Park Assist M5 | Câmeras, orientação luminosa e reconhecimento de placas. | Recursos conforme a documentação comercial consultada. | Monitoramento, LPR e localização de veículo; regra específica de realocação não avaliada. | Produto comercial; comparação documental, sem ensaio de custo ou desempenho. |
| Este trabalho | ESP32/AJ-SR04M; câmera/OCR independente; execução local. | Menor ordem disponível; ticket e reserva de 120 s. | Presença e identidade; realocação e FIFO de titulares prejudicados. | Bancada com dois nós observados e um caso de indisponibilidade; regras verificadas por cenários. |

Fonte: Elaborado pelos autores com base em Castro et al. (2017), Nascimento Junior et al. (2020), Coelho et al. (2023), Geng e Cassandras (2013), Shoup (2006) e TKH Security ([s. d.]). Nota: “não descrito” se refere às fontes consultadas; não demonstra inexistência do recurso. O estudo de Shoup fundamenta o problema, sem ser um sistema embarcado comparável funcionalmente.

A lacuna delimitada pelos trabalhos nacionais comparados é a ausência de descrição conjunta de vínculo ao ticket, confirmação temporizada e realocação do titular prejudicado, com tratamento explícito de leitura inválida. A literatura internacional já aborda alocação e reservas; portanto, a contribuição não é prioridade universal sobre esses conceitos. O recorte deste estudo é a integração reproduzível de componentes locais, contratos e regras de conflito, acompanhada de critérios verificáveis. A documentação comercial consultada descreve funcionalidades, mas não é um experimento comparativo de desempenho nem permite concluir que recursos não mencionados sejam inexistentes.

O conflito é tratado como problema de atribuição: identifica-se a vaga efetivamente ocupada e reorganiza-se a indicação ao titular prejudicado. A comparação com trabalhos anteriores é qualitativa, limitada às fontes citadas, sem busca sistemática exaustiva ou avaliação de superioridade comercial.

## 3 METODOLOGIA

## 3.1 Classificação e etapas da pesquisa

Trata-se de pesquisa aplicada, de caráter exploratório e descritivo, conduzida por desenvolvimento e prototipação incremental, com verificação funcional por cenários. A organização do trabalho acompanha práticas de engenharia de software: especificação de requisitos, definição arquitetural, implementação, integração e testes (Sommerville, 2016). Essa classificação descreve o procedimento realizado; não corresponde a experimento controlado com usuários, estudo estatístico de campo ou certificação do produto.

O procedimento compreendeu revisão bibliográfica e documental; levantamento de requisitos; definição das camadas e dos contratos MQTT, HTTP e Socket.IO; implementação incremental de regras, interfaces, persistência e OCR; montagem dos nós físicos; observação de telemetria real; e execução de regressões automatizadas em bancos e portas isolados. A evidência física disponível abrange A-01 e A-03; a falha de conexão de A-02 foi aproveitada como caso demonstrativo da resposta à indisponibilidade de um nó. Os cenários automatizados usam entradas sintéticas para tornar os conflitos repetíveis e não substituem a avaliação dos três nós em operação simultânea.

## 3.2 Requisitos

Os Quadros 2 e 3 apresentam onze requisitos funcionais (RF) e sete não funcionais (RNF), com comportamentos ou condições observáveis. Os códigos são utilizados na rastreabilidade dos cenários. A existência de um requisito não implica sua validação integral em campo: a cobertura física, a temporal e a computacional são explicitadas nas seções 3.4, 4.2 e 4.3.

Quadro 2. Requisitos funcionais do protótipo.

| Código/tipo | Requisito e condição observável |
| --- | --- |
| RF01 | Emitir ticket e atribuir a vaga saudável livre de menor ordem; manter reserva de 120 s desde a emissão, sem renovar o prazo por repetição. |
| RF02 | Receber placa válida na entrada por OCR ou cadastro operacional; recuperar o ticket ativo de uma placa já cadastrada. |
| RF03 | Receber presença/ausência por sensor dedicado; sem eco, erro ou comunicação recente, indicar leitura inválida e excluir a vaga de novas ofertas. |
| RF04 | Confirmar presença após 10 s no modo físico, distinguindo ocupação medida de identificação do titular. |
| RF05 | Descartar presença transitória antes da confirmação e registrar o falso positivo operacional. |
| RF06 | Correlacionar placa, ticket e vaga; exigir presença e identidade para confirmar o primeiro estacionamento do titular no modo físico. |
| RF07 | Realocar o titular prejudicado por outro ocupante para a vaga disponível de menor ordem, preservando o prazo original. |
| RF08 | Manter FIFO de titulares prejudicados quando não houver alternativa; não criar fila geral para novas entradas com pátio lotado. |
| RF09 | Permitir acompanhamento individual por QR Code e token, com vaga, prazo, duração, histórico e avisos de atualização. |
| RF10 | Reofertar vaga após 120 s de vacância válida contínua; suspender contagens em falha e reiniciar intervalo completo na recuperação. |
| RF11 | Persistir estado, tickets, fila, eventos e telemetria em SQLite, com recuperação e backup consistente. |

Fonte: Elaborado pelos autores a partir das regras e dos contratos implementados.

Quadro 3. Requisitos não funcionais do protótipo.

| Código/tipo | Requisito e condição observável |
| --- | --- |
| RNF01 | Distribuir atualizações por Socket.IO e recuperar o estado na reconexão; não fixar latência máxima sem medição. |
| RNF02 | Realizar atribuição e persistência em transação na instância única, evitando dupla reserva nos caminhos implementados. |
| RNF03 | Parametrizar confirmação, vacância, reserva e validade da telemetria, separando valores físicos dos de teste. |
| RNF04 | Manter detecção de presença independente da câmera; falha de identificação não deve converter presença em ausência. |
| RNF05 | Operar em rede local após preparar dependências e modelos, sem serviço externo obrigatório para OCR, broker ou banco. |
| RNF06 | Conectar nós aos identificadores já cadastrados por configuração; exigir configuração do pátio para acrescentar novas vagas. |
| RNF07 | Oferecer interfaces em navegador com temas claro/escuro e controle separado de operação e ticket; orientar consulta antes de dirigir ou após estacionar com segurança. |

Fonte: Elaborado pelos autores a partir das regras e dos contratos implementados.

## 3.3 Ambiente e ferramentas

O Quadro 4 apresenta as tecnologias e as responsabilidades dos componentes da arquitetura.

Quadro 4. Tecnologias empregadas por camada.

| Camada | Tecnologia |
| --- | --- |
| Firmware | C++ (Arduino), ESP32, AJ-SR04M em TRIG/ECHO, PubSubClient |
| Mensageria | MQTT, broker aedes embarcado no processo do servidor |
| Servidor | Node.js com NestJS (TypeScript) |
| Tempo real | Socket.IO sobre WebSocket, com sincronização após reconexão |
| Estado operacional | Estruturas em memória com recuperação em SQLite |
| Persistência | SQLite (banco relacional em arquivo) |
| Interfaces | Next.js com React (TypeScript) |
| Leitura de placas | Python com OpenCV e EasyOCR |

Fonte: Elaborado pelos autores.

A implementação adota cliente-servidor em rede local e quatro camadas lógicas: percepção/identificação, comunicação, processamento e aplicação. No computador, NestJS concentra API e Socket.IO na porta 3000 e o broker Aedes na porta 1883; Next.js atende na porta 3001. Cada ESP32 usa Wi-Fi de 2,4 GHz e publica por MQTT. Python, OpenCV e EasyOCR processam imagens e enviam placa e ponto por HTTP. SQLite mantém dados em arquivo local. O modo físico contém A-01, A-02 e A-03; a simulação separada contém 36 vagas e outro banco. Após preparar dependências e modelos, a operação local dispensa serviços externos de OCR, mensageria ou banco.

A Figura 1 apresenta as opções do lançador local. A opção 4 seleciona o leitor em A-02, enquanto a opção T inicia o diagnóstico OCR em A-01; o ponto deve corresponder ao enquadramento utilizado. As opções de configuração e gravação são ferramentas de preparação, e não resultados de validação das peças.

Figura 1. Menu de inicialização e ferramentas locais (reprodução textual do lançador).

![menu-iniciar.png](imagens/menu-iniciar.png)

Fonte: Elaborado pelos autores a partir de INICIAR.cmd.

## 3.4 Estratégia de validação

A unidade principal de verificação é o cenário funcional. Em 12 de outubro de 2026, testes/verificar-integracao.mjs executou nove cenários com API, cliente MQTT e Socket.IO, totalizando 141 asserções. Cada chamada HTTP confere seu status; verificações adicionais comparam estados, vínculos e eventos. Há 140 asserções nos nove cenários, incluindo uma reinicialização por cenário, e uma na limpeza final. A Tabela 2 discrimina essa contagem. O ambiente de regressão usa 36 vagas simuladas, banco temporário, confirmação e vacância de 1 s e espera de 1,3 s. Não se alteram os padrões físicos de 10 s e 120 s. Outras suítes exercitam o modo físico com mensagens sintéticas, recuperação, acesso e navegador. Nenhuma dessas contagens mede acurácia dos transdutores ou do OCR.

## 4 RESULTADOS E DISCUSSÕES

## 4.1 Sistema desenvolvido

## 4.1.1 Arquitetura e alocação de vagas

A arquitetura cliente-servidor possui quatro camadas lógicas: percepção/identificação (ESP32, ultrassom e câmera), comunicação (Wi-Fi, MQTT, HTTP e Socket.IO), processamento (regras e persistência) e aplicação (interfaces web). O backend é um monólito modular NestJS em instância única, com integração orientada a eventos e broker embarcado; não utiliza microsserviços. Next.js oferece painel (/), entrada (/cancela), acompanhamento individual (/app), diagnóstico (/hardware) e roteiro operacional (/roteiro). Estados e telemetria chegam à operação por Socket.IO; cada motorista autorizado recebe eventos do próprio ticket. /demo pertence à simulação separada, e geração de presença e reset não ficam habilitados no modo físico.

O mapa lógico contém 36 vagas em três setores, com preferência dist = base do setor + número da vaga; o modo físico utiliza apenas A-01, A-02 e A-03. dist é uma ordem de preferência, não distância medida ou rota. A alocação escolhe a vaga livre de menor ordem com sensor válido e recente. Estado e vínculo são gravados em transação SQLite na instância única; múltiplos servidores exigiriam coordenação adicional. O ticket recebe código SP<AAAAMMDD>-<sequencial>, placa válida informada por leitor ou operador, prazo de reserva e token individual. A geração de placas pertence apenas à simulação. Repetir a entrada de uma placa ativa recupera o ticket sem renovar o prazo. Sem vaga disponível, não é emitido novo ticket nem criada fila geral de entrada.

## 4.1.2 Ciclo de vida da vaga e confirmação temporizada

O servidor combina os estados do Quadro 5 com confirmação de presença, vacância e prazo independente para o primeiro estacionamento identificado do ticket. A saúde da leitura é uma condição adicional de oferta; indisponibilidade não equivale a vaga livre nem apaga o cadastro.

Quadro 5. Estados da vaga.

| Estado | Significado |
| --- | --- |
| free | Livre; alocável com leitura válida e recente no modo físico |
| reserved | Atribuída a um ticket; prazo original de chegada de 120 s |
| confirming | Presença detectada, ocupação em confirmação |
| occupied | Presença confirmada; vínculo ao ticket depende de identificação |
| cooldown | Vacância detectada, em contagem antes da reoferta |

Fonte: Elaborado pelos autores.

OCCUPANCY_CONFIRM_SECONDS confirma presença após 10 s; ausência anterior restaura o estado aplicável e registra falso positivo. A ocupação física não comprova identidade. DEBOUNCE_SECONDS exige 120 s de vacância antes da reoferta, ou 15 s no modo demo; nova presença interrompe essa contagem. O filtro local exige cinco leituras concordantes em ciclos nominais de 200 ms. Separadamente, RESERVATION_SECONDS define 120 s desde a emissão para o primeiro estacionamento identificado. Uma confirmação iniciada no prazo pode concluir sua janela de até 10 s. Sem estacionamento identificado, o ticket expira; a reserva é removida sem liberar uma vaga ocupada ou sem leitura válida. Releitura, realocação, fila e reinício não renovam o prazo. Confirmado o estacionamento, ele permanece ativo até a saída.

## 4.1.3 Identificação veicular e integração com o sensoriamento

Cada ESP32 publica em parking/<setor>/<vaga>, com deviceId, status, valid, distanceCm e telemetria. O servidor valida tópico, identidade e distância; occupied e vacant indicam presença e ausência válidas, e error e offline indicam indisponibilidade. Sem eco válido, o firmware informa erro; falha ou silêncio superior ao limite retira a vaga das opções de nova reserva. O diagnóstico apresenta “sem leitura válida” ou a causa da indisponibilidade, preservando cadastro, vínculos e histórico. O leitor envia POST /api/lpr com placa e local; entrada emite ou recupera ticket, e um identificador de vaga informa o ocupante. Câmera não cria presença. MQTT usa credenciais, OCR usa x-hardware-key e as interfaces operacionais exigem autorização. O motorista acessa somente o ticket autenticado por código e token. Esses controles não cifram o transporte local.

Quadro 6. Tratamento da identificação veicular.

| Situação da vaga na leitura | Tratamento |
| --- | --- |
| Livre, reservada ou em vacância | A placa é retida por até 30 s, aguardando o acionamento do sensor |
| Em confirmação | A placa é anexada à confirmação em curso |
| Ocupada com identidade nova ou titular ainda não identificado | Reavalia o vínculo e pode confirmar o titular ou realocar a reserva |
| Ocupada pelo mesmo veículo já vinculado | Registro sem nova realocação |

Fonte: Elaborado pelos autores.

## 4.1.4 Realocação automática e fila de espera

Com presença confirmada e placa reconhecida, o servidor localiza o ticket ativo e o compara com a vaga atribuída, conforme o Quadro 7. Sem identidade, a vaga permanece fisicamente ocupada, mas o primeiro estacionamento do titular não é confirmado e seu prazo pode expirar.

Quadro 7. Tratamento de conflitos de atribuição.

| Situação | Tratamento |
| --- | --- |
| Veículo na própria vaga atribuída | Presença e placa confirmam o titular; cessa o prazo de chegada |
| Veículo em vaga livre distinta | A vaga original é liberada e o ticket é revinculado à vaga em uso |
| Veículo em vaga atribuída a outro cliente | O ocupante é associado à vaga, com ticket quando existente; o titular prejudicado é realocado |

Fonte: Elaborado pelos autores.

A realocação atribui ao titular prejudicado a vaga disponível de menor ordem, registra o evento e atualiza seu aplicativo. Sem alternativa, o ticket entra em fila FIFO; uma liberação válida atende o primeiro ticket ainda ativo. Para quem não estacionou, realocação e fila preservam o prazo original, e a expiração remove o ticket da espera. A ordem considera a entrada, não a posição atual do motorista; uma implantação com orientação por percurso exigiria localização e modelagem dos corredores.

## 4.1.5 Gerador de tráfego

O gerador auxiliar representa chegadas, deslocamento, ocupação e saída, reutilizando regras do servidor. Os intervalos entre chegadas são exponenciais, com médias de 5,5 s (Calmo), 2,8 s (Normal) e 1,3 s (Horário de pico); chegadas com o pátio lotado são recusadas. O deslocamento dura de 3 a 8 s. A permanência é amostrada em 40–90 s para 65% das visitas, 90–180 s para 25% e 180–300 s para 10%, com média de 100 s. Esses valores foram escolhidos para exercitar o fluxo em tempo reduzido, sem calibração por dados de campo. /demo apresenta o roteiro integrado. Indicadores e durações desse ambiente não são medições de um estacionamento real.

## 4.1.6 Interfaces, persistência e indicadores

O painel e a entrada são acessados pela operação no computador local. A entrada aceita placa válida por cadastro ou leitor e apresenta ticket, vaga, prazo e QR Code imprimível. O QR abre /app com código e token individual; conhecer apenas o código não concede acesso remoto. O motorista vê placa, vaga vigente, histórico, contagem para estacionar e duração desde a emissão. Realocações e expiração geram avisos; o som depende de ativação e página aberta, sem push em segundo plano. Socket.IO atualiza estados, telemetria, registros recentes e eventos, e a reconexão solicita um retrato atual. O mapa distingue presença/ausência medida, confirmação, vacância e indisponibilidade, com contagens locais baseadas nos prazos do servidor. Requisições auxiliares recuperam dados quando a conexão cai. Os temas claro e escuro ajustam fundo, textos e contraste. A impressão usa o navegador; motor de barreira e impressora dedicada não integram o protótipo.

As Figuras 2 a 4 documentam as interfaces da sessão de bancada. O painel distingue a vaga em confirmação de vacância, a vaga sem leitura válida e a vaga livre. A entrada apresenta ticket e QR; o acompanhamento mostra o prazo e seu encerramento. As capturas são registros pontuais, não medições de latência ou acurácia.

Figura 2. Painel operacional: A-01 em confirmação de vacância, A-02 sem leitura válida e A-03 livre.

![painel-operacao.png](imagens/painel-operacao.png)

Fonte: Acervo dos autores (2026).

Figura 3. Emissão do ticket com QR Code e visualização do leitor OCR em A-01 (recorte da captura).

![entrada-ticket-ocr.png](imagens/entrada-ticket-ocr.png)

Fonte: Acervo dos autores (2026).

Figura 4. Acompanhamento individual: (a) ticket durante a janela de estacionamento; (b) expiração após 120 s sem conclusão identificada. Recorte à esquerda.

![acompanhamento-ocr.png](imagens/acompanhamento-ocr.png)

![ticket-expirado.png](imagens/ticket-expirado.png)

Fonte: Acervo dos autores (2026).

Na captura da Figura 3, a câmera está associada a A-01 e o ticket foi atribuído a A-03. A leitura da placa naquele ponto, isoladamente, não comprova o estacionamento identificado do titular em A-03. A Figura 4 registra a expiração desse ticket; não se interpreta o conjunto como demonstração física completa da realocação.

SQLite conserva spots, tickets e waiting_queue; operational_state mantém a recuperação, incluindo sequência, confirmações, prazo e token individual. O estado e suas tabelas espelho são gravados em transação, sem entrega transacional das notificações de rede. parking_events registra eventos e hardware_readings mantém as últimas 10.000 mensagens aceitas. O banco usa WAL e synchronous=FULL, com backup consistente pela API SQLite. No pacote portátil, os dados ficam no perfil local, fora da pasta de versão. Reinício recupera os vínculos sem renovar reservas e exige leituras ao vivo para retomar contagens físicas. O cronômetro do ticket inclui o deslocamento e congela na saída ou expiração; a média operacional usa as últimas 500 vacâncias com duração e mede ocupação confirmada.

## 4.2 Protótipo físico

O protótipo físico está montado para A-01, A-02 e A-03, com um ESP32 WROOM DevKit de 30 pinos e um AJ-SR04M de sonda separada por vaga. Na sessão de bancada de 12 de outubro de 2026, A-01 e A-03 enviaram leituras reais de presença e ausência, recebidas pelo servidor e apresentadas na interface. A indisponibilidade de A-02, decorrente da falha de conexão observada, foi aproveitada como caso demonstrativo de nó sem comunicação. O sistema manteve essa vaga sinalizada como sem leitura válida e excluída das opções de reserva, preservando cadastro e histórico. O caso representa o efeito operacional de um sensor/ESP32 indisponível; a causa física da falha não foi diagnosticada. Esse resultado demonstra operação parcial da bancada e integração de telemetria; não comprova operação simultânea dos três nós ou o fluxo físico completo com OCR. O firmware usa identificador exclusivo por vaga, e a webcam conecta-se ao computador. A Tabela 1 registra a pinagem e o limiar configurados.

As Figuras 5 e 6 registram a montagem dos três conjuntos e a operação em bancada. A presença física de três placas nas fotografias não comprova que todas transmitiam dados válidos: a comunicação observada de dois nós e o caso de indisponibilidade são discriminados nas Figuras 7 e 8.

Figura 5. Montagem em protoboards: (a) visão geral dos três conjuntos ESP32/AJ-SR04M; (b) disposição das sondas e dos cabos de alimentação.

![bancada-visao-geral.jpeg](imagens/bancada-visao-geral.jpeg)

![bancada-sondas.jpeg](imagens/bancada-sondas.jpeg)

Fonte: Acervo dos autores (2026).

Figura 6. Operação do software e acompanhamento da preparação do protótipo no computador.

![operacao-bancada.jpeg](imagens/operacao-bancada.jpeg)

Fonte: Acervo dos autores (2026).

Figura 7. Diagnóstico dos nós: A-01 e A-03 com leitura disponível e A-02 sem leitura válida.

![diagnostico-nos.png](imagens/diagnostico-nos.png)

Fonte: Acervo dos autores (2026).

Figura 8. Extratos de mensagens MQTT de A-01 e A-03, com identidade, estado, validade, distância e sequência (recortes da mesma captura).

![mensagens-mqtt.png](imagens/mensagens-mqtt.png)

![mensagens-mqtt.png](imagens/mensagens-mqtt.png)

Fonte: Acervo dos autores (2026).

A Figura 7 evidencia a resposta conservadora à ausência de comunicação de A-02: sem leitura válida, a vaga não integra as novas ofertas. A Figura 8 documenta mensagens recebidas dos outros nós. O estado publicado pelo firmware resulta do filtro de leituras concordantes; distanceCm registra a amostra de distância disponível na publicação, que pode coexistir com o estado anterior durante uma transição. As capturas não constituem aferição instrumental dos sensores.

Tabela 1. Mapeamento de pinos e limiar de detecção.

| Vaga | Pino TRIG | Pino ECHO | Limiar de presença |
| --- | --- | --- | --- |
| A-01 | GPIO 5 | GPIO 18 | 60 cm, ajustável |
| A-02 | GPIO 5 | GPIO 18 | 60 cm, ajustável |
| A-03 | GPIO 5 | GPIO 18 | 60 cm, ajustável |

Fonte: Elaborado pelos autores.

Cada nó utiliza GPIO 5 para TRIG, GPIO 18 para ECHO e GND comum. A montagem informada é alimentada por cabo USB e não inclui resistores externos; o pino de alimentação do AJ-SR04M foi ligado ao barramento positivo da protoboard, sem registro de medição de sua tensão ou do ECHO. Alimentar a placa por USB não comprova que esse sinal esteja limitado a 3,3 V: o nível depende da alimentação e do circuito do módulo. A compatibilidade da ligação direta ao ESP32 não foi caracterizada instrumentalmente e constitui limitação elétrica, à luz das condições de entrada publicadas pela Espressif Systems (2026). O firmware usa limiar de 60 cm, cinco leituras concordantes em ciclos nominais de 200 ms e atualização a cada mudança, reconexão e 15 s. Falta persistente de eco informa error; Last Will informa desconexão e 45 s sem mensagem tornam a vaga indisponível. Falhas suspendem contagens e preservam vínculos; a recuperação inicia novo intervalo completo. Mensagens retidas não autorizam alocação. Não há calibração automática.

OpenCV e EasyOCR processam os cartões, normalizam os caracteres e exigem duas leituras iguais antes do envio. O leitor aceita ponto fixo, regiões não sobrepostas e várias câmeras configuradas em JSON, com captura independente e OCR compartilhado no modo multicâmera. As regiões dependem de enquadramento e não rastreiam veículos. A bancada dispõe de uma webcam, associada a um ponto configurável; nas Figuras 3 e 4, o leitor está em A-01. A entrada pode ser cadastrada manualmente. Uma leitura em A-01 não identifica automaticamente o ocupante de A-02 ou A-03; confirmar tickets nesses pontos exige sua própria cobertura e associação. Cartões fictícios e alvos planos podem acompanhar carrinhos, respeitada a faixa útil. Heartbeat comunica o estado do leitor, sem comprovar acurácia de reconhecimento.

O fluxo implementado compreende entrada, ticket com prazo e QR, reserva, presença, identificação, confirmação do titular, eventual realocação ou fila, saída e vacância. Uma placa de outro ticket ativo revincula o ocupante e realoca o titular prejudicado; uma placa diferente sem ticket mantém a ocupação e também permite realocação. Sem identificar o titular, presença não encerra seu prazo, e leitura tardia não reativa ticket expirado. A identificação visual limita-se ao ponto configurado da webcam, A-01 nas capturas apresentadas. O uso de A-02 como nó indisponível demonstra a exclusão conservadora dessa vaga, mas não valida fisicamente o conflito com OCR; os respectivos contratos foram exercitados por entradas controladas em testes automatizados.

## 4.3 Verificações automatizadas

A execução de testes/verificar-integracao.mjs em 12 de outubro de 2026 aprovou os nove cenários da Tabela 2 e suas 141 asserções. A contagem é produzida pelo contador result.assertions: check() confere status HTTP e valores esperados, e uma asserção explícita verifica a entrega do evento por Socket.IO. A discriminação por cenário inclui seu reset inicial; a soma 9 + 8 + 14 + 13 + 9 + 12 + 12 + 53 + 10 = 140 é acrescida de uma verificação HTTP de limpeza final, resultando em 141. O cenário de lotação tem mais asserções porque inclui 36 emissões de ticket. Asserções repetidas de status e preparação não equivalem a casos independentes nem a 141 medições físicas. O relatório eletrônico registra nomes, contagens, data, API, broker e espera utilizados.

Como evidência complementar, testes/verificar-hardware.mjs aprovou 46 asserções de contratos físicos com clientes sintéticos; testes/verificar-reserva-acesso.mjs, 33 sobre prazo, identidade, recuperação e isolamento; testes/ticket-qr-alertas.mjs, 15 sobre QR e alertas; e testes/verificar-tempo-real-browser.mjs, 16 sobre atualização no navegador. São 110 verificações adicionais, separadas das 141 da regressão principal. A soma de 251 verificações nessas cinco suítes é uma contagem de asserções, não uma estimativa de confiabilidade. As últimas mudanças incluem recuperação de registros recentes e indicação imediata da leitura medida, preservando as janelas de confirmação e vacância.

Tabela 2. Rastreabilidade dos nove cenários e das 141 asserções da regressão.

| Cenário | Comportamento verificado | Asserções | Requisitos |
| --- | --- | --- | --- |
| 1. Alocação ordinal e idempotência | A-01 e A-02 na ordem; placa repetida recupera ticket. | 9 | RF01–RF02; RNF02 |
| 2. Validação HTTP | Placa, vaga e estado inválidos são rejeitados sem criar ticket. | 8 | RF02–RF03 |
| 3. Reserva e falso positivo | Ausência preserva reserva; presença breve é descartada. | 14 | RF01; RF04–RF05 |
| 4. Placa anterior ao sensor | Conflito realoca; Socket.IO entrega atualização ao ticket observado. | 13 | RF06–RF07; RF09; RNF01 |
| 5. Placa durante confirmação | Identificação recebida na janela reorganiza os vínculos. | 9 | RF04; RF06–RF07 |
| 6. Placa posterior à ocupação | Reavaliação de ocupação corrige a atribuição. | 12 | RF06–RF07 |
| 7. Saída, vacância e reoferta | Saída inicia cooldown e o intervalo completo permite nova oferta. | 12 | RF10 |
| 8. Lotação e FIFO | 36 emissões; entrada excedente recusada; titular aguardando recebe liberação. | 53 | RF01; RF07–RF08; RF10 |
| 9. MQTT e payloads | Cliente MQTT externo; descarte de payload inválido e ciclo de estado. | 10 | RF03; RF06; RF10 |
| Limpeza final (fora dos nove cenários) | Status HTTP do reset final. | 1 | Preparação/encerramento |
| Total | Aprovação dos resultados esperados para as entradas programadas. | 141 | 140 nos cenários + 1 final |

Fonte: Elaborado pelos autores a partir da execução de testes/verificar-integracao.mjs em 12 out. 2026. Nota: cada cenário inclui uma verificação de reset inicial; a limpeza final é discriminada separadamente.

As regras implementadas e os resultados da regressão possuem as seguintes condições de interpretação:

a) alocação: a entrada física fornece uma placa válida por leitor ou cadastro manual; o servidor escolhe a vaga livre de menor valor ordinal que tenha sensor recente e válido e a vincula ao ticket. Uma vaga sem comunicação não é tratada como disponível. A exclusividade refere-se à instância única; múltiplos servidores exigiriam coordenação adicional;

b) confirmação: presença inicia confirming; ausência anterior restaura o estado aplicável e registra o evento transitório. A ocupação da vaga independe da identidade, mas o estacionamento do titular exige placa reconhecida. Reoferta exige cooldown e leitura válida. Falhas suspendem contagens físicas; a retomada reinicia o intervalo. O prazo de chegada não é renovado por essas falhas;

c) realocação: uma placa diferente da reserva permite reconhecer outro ocupante e procurar alternativa para o titular prejudicado. Se o ocupante possui ticket ativo, seu vínculo é atualizado; se não possui, a ocupação permanece identificada pela placa. O painel e o aplicativo recebem a mudança da reserva, preservando o código do ticket;

d) fila: sem alternativa, o titular prejudicado aguarda em FIFO. A liberação atende o primeiro ticket ativo; a expiração retira da espera quem não estacionou no prazo. Essa fila não admite automaticamente novas entradas quando o sistema informa lotação;

e) identificação: o cache de 30 s associa uma placa anterior ao sensor; leituras durante ou após a confirmação completam ou reavaliam o vínculo. Sem placa, não se confirma o primeiro estacionamento do titular. A cobertura depende do ponto configurado e da legibilidade; uma câmera fixa não identifica vagas fora de sua imagem;

f) operação e encerramento: o motorista acompanha somente seu ticket por código e token. O prazo original é exibido até o estacionamento; na ausência deste, ocorre expiração. Depois de estacionar, a ausência na vaga registra saída. A duração desde a emissão congela no encerramento. Vacância válida por 120 s permite reoferta ou atendimento da fila, sem barreira física;

A contribuição está na associação de vaga a ticket, na correlação entre presença e identidade e no tratamento do conflito por realocação e fila. A regressão confirma os resultados esperados para as entradas programadas. A evidência física adicional mostra comunicação de dois nós, mas não mede acurácia do sensoriamento, eficiência do deslocamento ou desempenho comercial. O caso de indisponibilidade de A-02 evidencia a retirada de uma vaga sem telemetria da oferta; não substitui o ensaio de conflito com identidade e cobertura visual.

## 4.4 Indicadores operacionais simulados

A simulação produz indicadores de ocupação por setor, permanência média, tickets emitidos e realocações, que caracterizam a demanda simulada, e não um estacionamento real. A demanda média teórica de cada perfil, apresentada na Tabela 3, pode ser estimada pela lei de Little:

L = λ · W(1)

Onde:

L = número médio de veículos no pátio, caso não houvesse limite de vagas;

λ = taxa média de chegadas, inverso do intervalo médio entre chegadas (veículos/s);

W = permanência média, de 100 s na simulação.

Tabela 3. Demanda média teórica por perfil de tráfego (lei de Little).

| Perfil | Intervalo médio (s) | Demanda média teórica (veículos) | Relação com as 36 vagas |
| --- | --- | --- | --- |
| Calmo | 5,5 | ≈ 18 | Folga |
| Normal | 2,8 | ≈ 36 | Próximo da capacidade |
| Horário de pico | 1,3 | ≈ 77 | Acima da capacidade; chegadas excedentes recusadas |

Fonte: Elaborado pelos autores com base nos perfis de tráfego e na permanência média de 100 s. Valores teóricos, não observados.

O perfil Calmo opera com folga, o Normal aproxima-se da capacidade e o Horário de pico a excede; nesse último caso, a ocupação efetiva fica limitada às 36 vagas e as chegadas excedentes são recusadas na cancela. O cálculo considera apenas a permanência e não inclui o deslocamento até a vaga nem os intervalos de confirmação e de vacância, que prolongam o tempo em que cada vaga fica indisponível. São, portanto, valores teóricos esperados, e não resultados observados em ensaio.

## 4.5 Aspectos legais e éticos

Uma placa associável a uma pessoa natural identificada ou identificável deve ser tratada como dado pessoal, conforme a definição do art. 5º, inciso I, da Lei nº 13.709/2018 (Brasil, 2018). O vínculo entre placa, ticket e histórico exige finalidade definida e controle de acesso; uma placa fictícia de bancada não representa, por si, coleta de dados de um usuário real. O Quadro 8 resume os princípios considerados no projeto.

Quadro 8. Princípios de proteção de dados considerados no sistema.

| Princípio ou diretriz | Aplicação no sistema |
| --- | --- |
| Finalidade | A placa vincula o veículo ao ticket e à vaga, apoia a realocação e aparece nas consultas operacionais |
| Necessidade e minimização | Não são coletados dados do condutor; a detecção de presença, que é a função principal, não identifica pessoa alguma |
| Retenção | Recomenda-se prazo curto para o vínculo placa–ticket após o encerramento da permanência |
| Segurança | Sessão/chave operacional e token individual no HTTP e Socket.IO; transporte local sem TLS |
| Transparência | Necessária sinalização no local informando a existência de leitura de placas e sua finalidade |
| Agregação dos dados | Os indicadores de gestão são agregados por setor e por período, sem identificação individual |

Fonte: Elaborado pelos autores.

A implantação deve documentar a base legal aplicável ao tratamento, avaliar a hipótese de legítimo interesse (art. 7º, inciso IX) sem presumir que ela se aplica automaticamente e considerar o art. 20 da lei quando houver decisão tomada unicamente com base em tratamento automatizado que afete interesses do titular, inclusive quanto ao direito de solicitar revisão. A análise definitiva cabe ao responsável jurídico ou ao encarregado de dados da organização.

O acompanhamento não pressupõe manusear o telefone em movimento. O art. 252 do Código de Trânsito Brasileiro enquadra segurar ou manusear celular ao dirigir como infração gravíssima; essa conduta não é automaticamente classificada como crime pelo dispositivo (Brasil, 1997). O procedimento de uso consiste em consultar e, se desejado, imprimir o ticket antes de iniciar o deslocamento; durante a condução, manter a atenção na via. Se houver realocação, a consulta deve ocorrer após estacionar em local seguro e permitido, ou ser feita por passageiro, sem distrair o condutor. O operador pode orientar o motorista a partir do painel. Avisos sonoros, quando habilitados, são complementares e não autorizam manuseio ou uso de fones. O protótipo não detecta movimento nem bloqueia tecnicamente o celular; a segurança depende também do procedimento operacional.

## 4.6 AMEAÇAS À VALIDADE E À VIABILIDADE

As evidências permitem avaliar regras e integração de software, mas sua interpretação está sujeita às seguintes ameaças:

a) validade interna: temporizadores acelerados e entradas sintéticas favorecem repetibilidade, mas não reproduzem latência, perda de mensagens, instabilidade elétrica ou erros de OCR nas condições reais. O banco isolado evita interferência nos dados operacionais; não elimina defeitos fora dos caminhos exercitados;

b) validade externa: a bancada tem três identificadores, com operação observada em A-01 e A-03 e indisponibilidade de conexão em A-02, aproveitada como caso de falha de nó. Esse caso não isola defeito do sensor, do ESP32 ou da rede. A simulação de 36 vagas não demonstra capacidade física nessa escala. Uma webcam fixa não comprova identificação simultânea em todas as vagas; iluminação, posição e legibilidade condicionam a cobertura;

c) validade de construto: as 141 asserções incluem estados HTTP, resets, estados de domínio e um evento de rede, sem representar 141 veículos, ensaios independentes ou medidas de precisão. Cartões e alvos de bancada não reproduzem veículos em estacionamento real. As métricas de simulação não medem redução efetiva do tempo de procura;

d) validade das conclusões: nove cenários cobrem situações selecionadas, sem estimativa estatística de confiabilidade, cobertura total de código ou comparação controlada com outros sistemas. A prioridade é ordinal, sem localização ou cálculo de rota. A interação durante a condução continua sendo risco humano, mitigado pelo procedimento de consulta antes de dirigir e pelo apoio operacional;

e) identificação incompleta: presença e identidade são independentes. Sem placa reconhecida, não se confirma o primeiro estacionamento do titular e o prazo pode expirar, conservando a ocupação física. Uma placa diferente sem ticket permite realocação, mas não cria automaticamente ticket para esse ocupante. Não há bloqueio físico que impeça outro veículo de ocupar a vaga;

f) viabilidade elétrica e mecânica: o modelo foi identificado como AJ-SR04M, mas não foram fornecidas medições do barramento positivo ou do sinal ECHO. A ausência de resistores na montagem não comprova adequação elétrica. Mau contato de GND ou do ESP32 foi observado durante a bancada, evidenciando sensibilidade dos encaixes. Não há ensaio de durabilidade, certificação ou caracterização de faixa útil e acurácia das unidades;

g) viabilidade operacional e segurança: Wi-Fi, alimentação e computador central são pontos de dependência; falhas retiram vagas da oferta. SQLite recupera vínculos, prazos e tokens, mas a instância única não oferece redundância. Sessão/chave limita operação e token limita acesso ao ticket, inclusive no Socket.IO; o QR é compartilhável. Não há TLS, gestão de contas e perfis ou push em segundo plano. A utilização pressupõe rede privada, preparação prévia das dependências e procedimento de consulta seguro.

## 4.7 DECLARAÇÃO DE USO DE INTELIGÊNCIA ARTIFICIAL

Foram utilizados ChatGPT/Codex, da OpenAI, como apoio à organização e revisão de texto, revisão linguística, comparação entre documentação e código e elaboração ou revisão de código e instrumentos de teste. O uso foi assistivo: referências foram consultadas em suas fontes e os números de asserções foram obtidos por execução dos scripts, sem gerar observações físicas, participantes ou medições inexistentes. A ferramenta não figura como autora e não substitui a responsabilidade dos autores pela conferência do manuscrito, das fontes, da interpretação dos resultados e pela aprovação da versão submetida. Separadamente, EasyOCR é componente de reconhecimento de caracteres do sistema, distinto do auxílio de IA à redação.

## 5 CONCLUSÃO

Foi desenvolvido um protótipo de alocação dinâmica com arquitetura cliente-servidor em camadas, sensoriamento ESP32/AJ-SR04M por MQTT, identificação por câmera/OCR via HTTP, interfaces em tempo real e persistência SQLite. A bancada montada apresentou comunicação real de A-01 e A-03; A falha de conexão observada em A-02 foi aproveitada como caso demonstrativo: o sistema indicou ausência de leitura válida e não ofertou a vaga, mantendo seu cadastro e histórico. Leitura ausente, erro ou desconexão não tornam a vaga livre: a oferta depende de informação válida e recente, preservando-se histórico e vínculos. Atribuição ordinal, reserva de 120 s, correlação entre presença e identidade, realocação e fila estão implementadas. O acompanhamento individual utiliza QR e token, com consulta antes da condução ou após estacionar em local seguro.

A verificação computacional executou nove cenários e aprovou 141 asserções: 9, 8, 14, 13, 9, 12, 12, 53 e 10 nos cenários, somando 140, e uma na limpeza final. A Tabela 2 e o relatório do script testes/verificar-integracao.mjs identificam sua origem. Esses resultados sustentam os comportamentos programados de alocação, validação, confirmação, identificação, realocação, fila e liberação, sem equivaler a acurácia física ou cobertura exaustiva. O caso A-02 demonstra resposta conservadora à falta de comunicação, sem comprovar diagnóstico de defeito físico. A operação válida simultânea dos três nós, a ausência de caracterização elétrica instrumental, a cobertura visual e a avaliação com usuários delimitam a generalização dos resultados. A contribuição demonstrada é a integração rastreável de regras, contratos e observabilidade; a prontidão comercial e benefícios quantitativos em campo não foram comprovados.

## REFERÊNCIAS

AJ-SR04M: Arduino distance measuring transducer sensor: user manual. [S. l.: s. n.], [s. d.]. Disponível em: https://mantech.co.za/Datasheets/Products/AJ-SR04M-200925A.pdf. Acesso em: 12 out. 2026.

BRASIL. Lei nº 13.709, de 14 de agosto de 2018. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília, DF: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm. Acesso em: 20 out. 2026.

BRASIL. Lei nº 9.503, de 23 de setembro de 1997. Institui o Código de Trânsito Brasileiro. Art. 252, texto compilado. Brasília, DF: Presidência da República, 1997. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm. Acesso em: 12 out. 2026.

CASTRO, M. R. O.; TEIXEIRA, M. A.; NAKAMURA, L. H. V.; MENEGUETTE, R. I. Gerenciamento automático de vagas em estacionamentos baseado em redes de sensores sem fio para ITS. In: WORKSHOP DE COMPUTAÇÃO URBANA (CoUrb), 1., 2017, Belém. Anais [...]. Porto Alegre: Sociedade Brasileira de Computação, 2017. Disponível em: https://sol.sbc.org.br/index.php/courb/article/view/2568. Acesso em: 23 out. 2026.

COELHO, E. J.; CARVALHO, I. S.; FERREIRA, T. R. M.; RAMOS, C. A. Vaga Fácil: sistema embarcado para gerenciamento de estacionamentos. Revista Científica da UNIFENAS, Alfenas, v. 5, n. 3, p. 40-54, 2023. Disponível em: https://revistas.unifenas.br/index.php/revistaunifenas/en/article/download/877/333. Acesso em: 4 out. 2026.

ESPRESSIF SYSTEMS. ESP32-WROOM-32 datasheet. Versão 3.8. [S. l.]: Espressif Systems, 2026. Seção 5: Electrical characteristics. Disponível em: https://documentation.espressif.com/esp32-wroom-32_datasheet_en.pdf. Acesso em: 12 out. 2026.

FETTE, I.; MELNIKOV, A. RFC 6455: the WebSocket protocol. [S. l.]: Internet Engineering Task Force, 2011. Disponível em: https://www.rfc-editor.org/rfc/rfc6455. Acesso em: 20 out. 2026.

GENG, Y.; CASSANDRAS, C. G. New “Smart Parking” System Based on Resource Allocation and Reservations. IEEE Transactions on Intelligent Transportation Systems, v. 14, n. 3, p. 1129–1139, 2013. DOI: 10.1109/TITS.2013.2252428. Disponível em: https://people.bu.edu/cgc/Published/TITSprint_09_13.pdf. Acesso em: 12 out. 2026.

GERLOUGH, D. L.; HUBER, M. J. Traffic flow theory: a monograph. Special Report 165. Washington, DC: Transportation Research Board, 1975. Disponível em: https://onlinepubs.trb.org/onlinepubs/sr/sr165/165.pdf. Acesso em: 20 out. 2026.

LAROCA, R.; SEVERO, E.; ZANLORENSI, L. A.; OLIVEIRA, L. S.; GONÇALVES, G. R.; SCHWARTZ, W. R.; MENOTTI, D. A robust real-time automatic license plate recognition based on the YOLO detector. In: INTERNATIONAL JOINT CONFERENCE ON NEURAL NETWORKS (IJCNN), 2018, Rio de Janeiro. Proceedings [...]. [S. l.]: IEEE, 2018. p. 1-10. DOI: 10.1109/IJCNN.2018.8489629. Disponível em: https://arxiv.org/abs/1802.09567. Acesso em: 23 out. 2026.

NASCIMENTO JUNIOR, G. L.; SOUZA JUNIOR, V.; CEZÁRIO, A. L. O.; BORGES, J. E. V. Sistema de gerenciamento de um estacionamento inteligente utilizando sensores de efeito Hall. Revista Eletrônica de Iniciação Científica em Computação, Porto Alegre, 2020. Disponível em: https://journals-sol.sbc.org.br/index.php/reic/article/download/1714/1563/5150. Acesso em: 23 out. 2026.

OASIS. MQTT Version 3.1.1: OASIS Standard. [S. l.]: OASIS Open, 2014. Disponível em: https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html. Acesso em: 20 out. 2026.

PEREIRA, R. H. M.; WARWAR, L.; PARGA, J.; BAZZO, J.; BRAGA, C. K. V.; HERSZENHUT, D.; SARAIVA, M. Tendências e desigualdades da mobilidade urbana no Brasil I: o uso do transporte coletivo e individual. Texto para Discussão nº 2673. Rio de Janeiro: Ipea, 2021. Disponível em: https://repositorio.ipea.gov.br/items/0597865a-d364-4451-9952-d910509fdc10. Acesso em: 20 out. 2026.

SHOUP, D. C. Cruising for parking. Transport Policy, v. 13, n. 6, p. 479–486, 2006. DOI: 10.1016/j.tranpol.2006.05.005. Disponível em: https://escholarship.org/uc/item/55s7079f. Acesso em: 12 out. 2026.

SOMMERVILLE, I. Software engineering. 10. ed. Boston: Pearson, 2016. Disponível em: https://www.pearson.com/en-us/subject-catalog/p/software-engineering/P200000003258. Acesso em: 12 out. 2026.

TKH SECURITY. Park Assist: parking guidance solutions. [S. l.]: TKH Security, [s. d.]. Disponível em: https://tkhsecurity.com/park-assist-solutions/. Acesso em: 12 out. 2026.
