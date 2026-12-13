# Smart Parking — guia de estudo da equipe para a banca

**Sistema de Alocação Dinâmica de Vagas de Estacionamento via IoT com Realocação em Tempo Real**

**Equipe:** Yanne Portela Osório · Leandro Klaus Santos Lima · Paulo Ygor Andrade Oliveira.  
**Orientadora:** Márcia Priscila Pimentel da Silva.  
**Edição de estudo:** 8 de dezembro de 2026.

## Como usar este material

Este documento reúne o funcionamento da implementação atual e, depois, o conteúdo dos 13 slides, incluindo a capa. Cada slide apresenta uma **fala auxiliar**: ela é uma orientação de raciocínio para o apresentador desenvolver sua própria explicação. **Não é a fala definitiva, não deve ser decorada nem lida como roteiro obrigatório.**

Primeiro, todos devem entender a parte técnica, inclusive os assuntos apresentados pelos colegas. Depois, cada integrante deve transformar as orientações de seus slides em uma explicação natural, mantendo os conceitos e os limites descritos aqui.

O material acompanha o código, o artigo e a apresentação existentes nesta edição. Distingue três coisas: o que está implementado no software; o comportamento previsto para a bancada; e o que foi efetivamente verificado. Os testes de software foram executados. A montagem e o reconhecimento real pela webcam precisam ser ensaiados com as peças. Quando esses ensaios ocorrerem, a equipe deve acrescentar seus resultados observados à preparação da defesa.

Não é necessário decorar todos os nomes de arquivos ou endpoints. É necessário conseguir explicar **quem produz cada informação, quem toma a decisão, onde os dados ficam e quais evidências sustentam a resposta**.

## Organização do guia

1. Visão geral e contribuição do projeto.
2. Arquitetura, tecnologias e componentes físicos.
3. Funcionamento da entrada, reserva, ocupação, realocação e saída.
4. Comunicação, firmware, câmera e falhas.
5. Banco de dados, recuperação e indicadores.
6. Interfaces, execução, segurança e verificações.
7. Perguntas de aprofundamento para a banca.
8. Conteúdo de cada slide e fala auxiliar.
9. Preparação da equipe e consulta rápida.

---

# Parte I — Entender o projeto inteiro

## 1. O que é o Smart Parking

O Smart Parking é um protótipo de gestão de vagas que relaciona **vaga, veículo e ticket**. A proposta é atribuir uma vaga ao motorista na entrada e manter a orientação atualizada quando a situação do estacionamento muda.

Um sistema que mostra somente “livre” ou “ocupada” fornece informação de disponibilidade. Nosso sistema também mantém um vínculo operacional: “este ticket recebeu esta vaga”. Se outro veículo identificado ocupar a vaga atribuída, o servidor reorganiza os vínculos e procura uma alternativa para o motorista prejudicado. Sem alternativa, esse ticket aguarda na fila pela próxima vaga disponibilizada.

A reserva é uma decisão do software. Ela não impede fisicamente que outro veículo ocupe o espaço. O tratamento desse conflito é justamente parte da proposta.

### 1.1 As três informações que ninguém pode confundir

| Informação | Pergunta respondida | Origem |
| --- | --- | --- |
| Presença | Existe um alvo ocupando a região observada da vaga? | Sensor ultrassônico e firmware do ESP32 |
| Identidade | Qual placa foi reconhecida naquele ponto? | Webcam, OpenCV e EasyOCR |
| Atribuição | Qual ticket deve utilizar qual vaga? | Regras do servidor |

O sensor não lê placa. A câmera não reserva vaga por conta própria. O ESP32 não decide a realocação. **O backend correlaciona as informações e decide o estado operacional.**

### 1.2 Objetivo geral e objetivos específicos

O objetivo geral é integrar presença, identidade e alocação para manter uma indicação de vaga ao motorista durante a operação.

Os objetivos específicos são detectar presença; receber a identificação por placa; evitar que uma passagem breve vire imediatamente uma ocupação; vincular vagas a tickets; tratar conflitos com realocação ou fila; atualizar as interfaces; e registrar os acontecimentos com recuperação do estado após reinício.

### 1.3 Qual é a contribuição

A contribuição apresentada é a integração dessas responsabilidades em um fluxo verificável de atribuição e atualização da vaga. O destaque é o tratamento da vaga atribuída que acaba ocupada por outro veículo identificado.

Na comparação com a literatura, explicar o recorte dos trabalhos examinados. Não afirmar que nenhum outro sistema no mundo possui funcionalidade semelhante. Os trabalhos relacionados fundamentam a análise; uma alegação de ineditismo universal exigiria uma investigação diferente.

### 1.4 Qual é o método acadêmico

O artigo enquadra o trabalho como pesquisa aplicada, orientada pela **Design Science Research**: partir de um problema, definir requisitos, construir um artefato e avaliar seu funcionamento.

O artefato é o sistema implementado, com seus contratos de integração, interfaces e regras. A verificação computacional observa o comportamento do software. O ensaio físico observa sensores, alvos, alimentação, rede e leitura da câmera. Esses dois níveis de evidência não são equivalentes.

## 2. Qual versão estamos apresentando

| Aspecto | Operação física | Modo separado de simulação |
| --- | --- | --- |
| Configuração | `APP_MODE=hardware` | `APP_MODE=demo` |
| Vagas padrão | A-01, A-02 e A-03 | 36 vagas: três setores com 12 |
| Presença | Mensagens dos ESP32 | Entradas controladas e gerador de movimento |
| Placa na entrada | Cadastro do operador ou leitor configurado para a entrada | Pode utilizar placas geradas para a simulação |
| Identificação visual recomendada | Uma webcam fixa na A-02 | Placas informadas pelo roteiro |
| Confirmação de ocupação | 10 s por padrão | 10 s no inicializador de demonstração |
| Confirmação de vacância | 120 s por padrão | 15 s no inicializador de demonstração |
| Banco no inicializador | `smartparking-hardware.db` | `smartparking-demo.db` |
| Comandos de simulação e reset | Desativados para não fabricar leituras físicas | Habilitados |

Os mesmos mecanismos centrais de alocação, confirmação e realocação são exercitados nos dois modos, mas a origem das entradas e a exigência de saúde dos sensores diferem. As 36 vagas não significam que 36 sensores estejam montados.

“Versão final do protótipo” identifica a implementação preparada para essa arquitetura. Não significa que medições de bancada, segurança comercial ou operação em grande escala já tenham sido comprovadas.

### 2.1 Simulação aleatória e demonstração guiada

O modo de simulação oferece dois recursos diferentes. O gerador de movimento cria chegadas e permanências aleatórias; a central de demonstração executa uma sequência controlada para mostrar o fluxo. Uma demonstração guiada não é uma amostra aleatória de um estacionamento.

No gerador, o intervalo entre chegadas segue uma distribuição exponencial: `intervalo = -média × ln(U)`, com U aleatório no intervalo adequado. Esse modelo corresponde à hipótese de chegadas de um processo de Poisson, não a uma medição da demanda real da bancada.

| Perfil | Intervalo médio entre chegadas |
| --- | --- |
| Calmo | 5,5 s |
| Normal | 2,8 s |
| Horário de pico | 1,3 s |

O deslocamento simulado varia de 3 a 8 s. A permanência é amostrada em três faixas: 65% entre 40 e 90 s, 25% entre 90 e 180 s e 10% entre 180 e 300 s. A média teórica dessas faixas é 100 s. É uma configuração de demonstração, sem ajuste estatístico a dados coletados de um estabelecimento.

Se a banca perguntar a relação com a lei de Little, a estimativa `L = λ × W`, usando W = 100 s e λ igual ao inverso do intervalo médio, produz aproximadamente 18,2, 35,7 e 76,9 veículos de demanda teórica. Esses valores simplificam o modelo, não incluem todo o deslocamento ou os intervalos de indisponibilidade, e não são contagens observadas. No cenário de 36 vagas, entradas sem alternativa são recusadas; a demanda teórica de pico não cria mais vagas que a capacidade configurada.

## 3. Componentes físicos e papel de cada um

| Componente | Quantidade de referência | Papel |
| --- | --- | --- |
| ESP32 WROOM DevKit, 30 pinos | 3 | Executar o firmware de uma vaga e transmitir as leituras por Wi-Fi |
| Sensor ultrassônico com sonda separada | 3 | Medir a distância até o alvo observado |
| Webcam USB | 1 | Capturar imagens para o leitor no notebook |
| Notebook | 1 | Executar backend, broker, SQLite, interfaces e leitor Python |
| Rede Wi-Fi de 2,4 GHz | Uma rede da bancada | Interligar ESP32, notebook e celular, sem isolamento de clientes |
| Protoboard de 830 pontos | 4 disponíveis | Apoiar conexões sem montagem definitiva |
| Jumpers macho × macho | 40 disponíveis | Conectar os componentes na protoboard |
| Resistores de 1 kΩ e 2 kΩ | Um par por nó, se ECHO for 5 V | Adequar o nível de retorno ao ESP32 |
| Cabos USB e fontes adequadas | Conforme a montagem | Programar e alimentar as três placas e conectar a webcam |
| Carrinhos, cartões e suportes | Conforme a bancada | Representar veículos e fornecer alvos detectáveis e identificadores legíveis |

O modelo e a revisão dos sensores adquiridos ainda precisam ser confirmados. A família JSN-SR04T é referência no artigo, não uma identificação comprovada das três unidades. A especificação do HC-SR04, citada como componente originalmente previsto, não caracteriza os sensores atuais.

### 3.1 Por que um ESP32 por vaga

Essa configuração acompanha o material disponível e organiza a bancada em nós independentes. Cada placa possui seu identificador, lê seu próprio sensor e publica no tópico da sua vaga. Os mesmos GPIO podem ser utilizados nas três placas porque são circuitos separados.

Uma arquitetura com uma placa lendo vários sensores seria possível com outro arranjo, mas não é a configuração adotada nesta implementação.

### 3.2 Ligações e divisor de tensão

Em cada ESP32, o firmware utiliza GPIO 5 para TRIG e GPIO 18 para ECHO. O sensor e o ESP32 compartilham GND. A alimentação deve seguir o modelo real do sensor.

Se o ECHO for de 5 V, o divisor nominal é:

```text
ECHO do sensor -- 1 kohm -- ponto ligado ao GPIO 18
                            |
                          2 kohm
                            |
                           GND
```

Pela divisão resistiva, 5 V sobre 1 kΩ + 2 kΩ produzem aproximadamente 3,33 V no ponto de leitura: `5 × 2 / (1 + 2)`. É necessário conferir os níveis elétricos e as conexões da unidade real antes de energizar. Esse circuito não é uma fonte de alimentação nem substitui a confirmação da compatibilidade do TRIG.

### 3.3 Como o ultrassom mede distância

O firmware envia um pulso no TRIG e mede a duração do retorno no ECHO. A distância é calculada pelo tempo de viagem do som, dividido por dois, porque o pulso vai ao alvo e retorna.

A fórmula utilizada no sketch é `distância em cm = duração em microssegundos × 0,0343 / 2`. O limiar inicial é 60 cm, parametrizado no arquivo de configuração. Abaixo desse limiar, o firmware considera presença, desde que a leitura seja válida e passe pelo filtro.

Esse limiar é um ponto inicial de configuração; não é uma distância de montagem universal ou uma calibração automática. Temperatura, alvo, ângulo e reflexões podem afetar as medições. O sistema aplica uma regra de presença, não uma caracterização metrológica dos sensores.

### 3.4 Por que os carrinhos podem precisar de um alvo maior

Um carrinho pequeno pode refletir pouco ultrassom, apresentar superfícies inclinadas ou ficar dentro da zona cega do sensor. Um alvo plano maior preso ao carrinho pode melhorar a detecção. A área voltada à câmera e a área voltada à sonda podem exigir orientações diferentes.

A montagem deve produzir duas condições mensuráveis: alvo presente dentro do limiar e alvo ausente com eco válido do fundo. Sem eco não é possível concluir automaticamente “vaga livre”. Na bancada, um anteparo fixo ao fundo pode fornecer essa referência, desde que respeitada a faixa útil do sensor real.

### 3.5 Como usar a única webcam

A configuração mais simples é deixar a câmera fixa na A-02 e cadastrar as placas na entrada pelo operador. Isso permite demonstrar presença nas três vagas e reconhecer quem ocupa a A-02.

Nas vagas A-01 e A-03, sem um ponto de imagem associado, a presença pode ser vinculada ao titular da reserva. Não há comprovação visual da identidade nessas vagas nessa configuração.

O leitor possui uma alternativa de regiões não sobrepostas da mesma imagem. Cada região é associada a um ponto, como entrada ou A-02. Ela exige enquadramento fixo e caracteres legíveis. Não cria novas câmeras, não rastreia o veículo de forma autônoma e não garante que quatro cartões pequenos serão reconhecidos numa única imagem.

## 4. Arquitetura e tecnologias

```text
ESP32 + sensor
    | Wi-Fi / MQTT, porta 1883
    v
Broker Aedes no notebook ---> Backend NestJS ---> SQLite local
                                  ^  |
                                  |  | HTTP e Socket.IO, porta 3000
Webcam -> Python/OpenCV/EasyOCR ---+  v
                            Frontend Next.js, porta 3001
                            painel / entrada / app / diagnóstico
```

| Tecnologia | Onde é utilizada | Responsabilidade |
| --- | --- | --- |
| C++ no ambiente Arduino/ESP32 | Firmware | Medição, filtro, diagnóstico e publicação |
| WiFi e PubSubClient | ESP32 | Conexão Wi-Fi e cliente MQTT |
| MQTT | Campo e servidor | Transporte de estados e telemetria por tópicos |
| Aedes | Backend | Broker MQTT embarcado no processo Node |
| Node.js | Notebook | Ambiente de execução do backend; o pacote inclui Node 24.12.0 para Windows x64 |
| TypeScript e NestJS | Backend | Endpoints, máquina de estados, tickets, alocação e integração |
| SQLite e better-sqlite3 | Backend | Persistência local e transações |
| Socket.IO | Backend e navegadores | Eventos de atualização das interfaces e dos tickets |
| Next.js e React | Frontend | Telas de operação e acompanhamento |
| Python | Notebook | Processo independente de leitura de placas |
| OpenCV | Leitor | Captura e preparação da imagem e recortes |
| EasyOCR | Leitor | Reconhecimento dos caracteres na imagem |
| JSON | Mensagens | Formato de dados utilizado nos contratos MQTT e HTTP |

Next.js utiliza a família 14, React a família 18 e NestJS a família 10 nesta implementação. Os números exatos de dependências estão nos arquivos do pacote; os papéis de cada camada são mais importantes para a defesa que decorar versões secundárias.

### 4.1 O que significa backend, frontend e firmware

**Firmware** é o programa gravado no ESP32. **Backend** é o servidor que recebe os dados e toma decisões. **Frontend** é a interface acessada no navegador. O leitor Python é outro processo no notebook, responsável por transformar imagem em identificação.

Nenhuma regra depende de manter uma aba do painel aberta para funcionar. O backend continua processando enquanto estiver ativo. Fechar o servidor interrompe o processamento, mesmo que o navegador permaneça aberto.

### 4.2 Por que MQTT, HTTP e Socket.IO coexistem

MQTT organiza publicações dos dispositivos por tópicos. O sensor publica para o broker, e o servidor assina os tópicos de interesse. HTTP atende solicitações como cadastro de placa, consulta e backup. Socket.IO distribui mudanças para as interfaces conectadas, usando transporte WebSocket na configuração do navegador.

São responsabilidades diferentes dentro da mesma arquitetura. O fato de HTTP também poder transportar dados de sensores não torna o uso de MQTT obrigatório ou exclusivo: ele foi escolhido para organizar a comunicação dos nós.

Socket.IO é uma biblioteca com seus próprios eventos e protocolo de aplicação. Dizer que usa WebSocket não significa que um cliente WebSocket puro possa consumir diretamente todos os seus eventos sem implementar o protocolo correspondente.

A [norma MQTT 3.1.1 da OASIS](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html) fundamenta a organização de publicação e assinatura. As garantias efetivas do protótipo dependem da configuração e do cliente utilizados, não somente da existência de opções na norma.

### 4.3 Rede local e funcionamento sem internet

Durante a operação, os componentes precisam se comunicar na mesma rede local. O ESP32 precisa alcançar o IP do notebook e a porta MQTT. O celular precisa alcançar as portas da interface e da API. Estar na mesma rede Wi-Fi com internet não garante isso: isolamento entre clientes pode impedir a comunicação local.

Com dependências e modelos de OCR preparados, o reconhecimento e as regras não exigem um serviço externo de nuvem. Internet é necessária na preparação para instalar pacotes e obter modelos que ainda não estejam presentes. O servidor e o banco ficam no notebook.

## 5. O fluxo completo do motorista

### 5.1 Entrada e emissão do ticket

O operador informa uma placa válida na tela de entrada, ou um leitor configurado para `entrada` envia a placa. O servidor procura primeiro um ticket ativo da mesma placa. Se existir, reaproveita esse ticket, evitando uma nova reserva a cada leitura repetida da câmera.

Se não existir ticket ativo, o servidor escolhe a vaga livre e ofertável de menor prioridade ordinal. No modo físico, isso exige leitura recente e válida do sensor. Com as três vagas disponíveis, a ordem padrão é A-01, A-02 e A-03.

O ticket associa placa, vaga e instante de entrada. O código segue o formato `SPAAAAMMDD-sequência`; sua data é produzida em UTC. A sequência é preservada na recuperação do banco. O identificador não é uma autenticação do motorista.

Se não houver vaga ofertável, o servidor retorna uma indicação de lotação. Isso significa ausência de alternativa disponível segundo o software; pode haver vagas fisicamente vazias, mas sem sensor confiável. O diagnóstico esclarece a diferença.

### 5.2 O que significa “vaga mais próxima”

A implementação usa uma ordem relativa cadastrada, não GPS ou medição em metros. No cenário lógico, o setor A precede B e C, e a numeração ordena as vagas dentro do setor. No protótipo físico padrão, só A-01, A-02 e A-03 participam da oferta.

Portanto, “mais próxima” deve ser explicado como **menor valor ordinal entre as alternativas ofertáveis**. A posição atual do veículo e o caminho nos corredores não são calculados.

### 5.3 Reserva e acompanhamento

A vaga passa a `reserved` e fica vinculada ao ticket, deixando de ser alternativa para novas entradas. O motorista pode abrir seu ticket no navegador do celular, em `/app?ticket=CODIGO`.

Uma indicação de vaga vazia enquanto ela está somente reservada não cancela o vínculo: o carro pode estar a caminho. A implementação não possui uma regra automática de expiração de reserva por ausência de chegada. Esse é um limite relevante em uma evolução operacional.

### 5.4 Presença e confirmação

O firmware identifica uma mudança consistente e publica `occupied`. O servidor inicia `confirming`, com prazo padrão de 10 s. Se receber `vacant` antes de confirmar, trata a ocorrência como presença transitória e restaura a situação anterior.

Se a reserva já existia, ela é preservada. Se a vaga era livre, retorna à situação livre, respeitando a saúde do sensor para sua oferta. Esse filtro não prova que o alvo era ou não um veículo; ele aplica uma regra temporal.

O intervalo no servidor começa depois da comunicação da presença filtrada. Por isso, o tempo total não é exatamente dez segundos desde que alguém move o carrinho: inclui medição, filtro, transmissão e processamento.

### 5.5 Identificação do ocupante

A placa pode chegar antes da presença, durante a confirmação ou depois da ocupação confirmada. O servidor trata essas ordens de chegada.

| Momento da leitura de placa | Tratamento |
| --- | --- |
| Vaga livre, reservada ou em vacância | Guarda a leitura por até 30 s, aguardando presença |
| Confirmação em andamento | Anexa ou atualiza a identidade da confirmação |
| Ocupação já confirmada com identidade diferente | Reavalia os vínculos e pode disparar realocação |
| Mesmo ocupante já associado | Mantém o acompanhamento, sem uma nova entrada por leitura repetida |

Uma placa sozinha não transforma a vaga em ocupada. A presença precisa vir do canal do sensor.

### 5.6 Ocupação normal

Quando a identidade corresponde ao titular da reserva, a vaga passa a `occupied`, o ticket passa a `estacionado` e o aplicativo é atualizado. Sem identidade reconhecida, o sistema pode assumir o titular da reserva, preservando uma limitação de detecção de conflitos.

### 5.7 Realocação: exemplo que todos devem dominar

1. `ABC1D23` recebe A-01.
2. `DEF2G34` recebe A-02.
3. O veículo `ABC1D23` ocupa A-02, com presença do sensor e identificação pela câmera da A-02.
4. O servidor identifica que esse ticket estava atribuído a outra vaga.
5. A reserva anterior A-01 pode ser liberada e o ticket de `ABC1D23` passa a acompanhar A-02.
6. O ticket de `DEF2G34`, prejudicado pela ocupação, recebe outra vaga ofertável. No roteiro simples, a alternativa é A-01.
7. Os aplicativos são atualizados; os códigos dos tickets continuam os mesmos.

A A-01 só será uma alternativa se estiver disponível segundo as regras e a saúde do sensor. Outros acontecimentos ou tickets em fila podem alterar a alternativa efetiva. Não decorar o resultado ignorando o estado real do pátio.

Se o veículo identificado não tiver ticket ativo, o sistema pode preservar a placa observada na vaga e realocar o titular prejudicado. Isso não cria automaticamente um ticket para o ocupante desconhecido.

### 5.8 Fila FIFO

FIFO significa *First In, First Out*: o primeiro ticket inserido é o primeiro a ser atendido por uma liberação compatível com as regras.

A fila implementada atende o motorista que **perdeu uma reserva e não encontrou alternativa**. Ela não é uma fila de autorização de entrada para todos os novos veículos quando o estacionamento está sem vagas.

Quando uma vaga se torna ofertável, o servidor pode atribuí-la ao primeiro ticket aguardando. Essa ordem também é persistida e recuperada do banco.

### 5.9 Saída e vacância

Quando uma vaga ocupada recebe `vacant`, o ticket associado passa a `saiu`, o servidor registra a duração da ocupação e a vaga entra em `cooldown`.

No modo físico, são 120 s por padrão antes da reoferta. Nova presença durante essa contagem inicia tratamento de ocupação e cancela a liberação anterior. Erro ou perda de comunicação impede que a vaga seja oferecida apenas porque um cronômetro terminou.

“Saída” representa a liberação detectada **da vaga**, não a comprovação de que o carro atravessou um portão e saiu do estabelecimento. Não existe um sensor de portão de saída integrado nesta bancada.

## 6. Estados e temporizadores

| Estado da vaga | Significado | Está disponível para nova reserva? |
| --- | --- | --- |
| `free` | Sem vínculo de reserva ou ocupação no estado atual | Somente se o sensor estiver recente e válido no modo físico |
| `reserved` | Atribuída a um ticket | Não |
| `confirming` | Presença em confirmação | Não |
| `occupied` | Ocupação confirmada | Não |
| `cooldown` | Ausência detectada, aguardando confirmação de vacância | Não |

O estado operacional e a condição do dispositivo são dimensões diferentes. Uma vaga pode estar logicamente `free` e, mesmo assim, não ser ofertável por falta de leitura. `error` e `offline` são estados recebidos do dispositivo, não novos estados da máquina de vagas.

| Parâmetro | Valor de referência | Responsabilidade |
| --- | --- | --- |
| Ciclo de amostragem | 200 ms nominais | Firmware |
| Leituras concordantes | 5 | Firmware |
| Limiar inicial | 60 cm, ajustável | Configuração do firmware |
| Heartbeat de presença | 15 s | Firmware |
| Keepalive MQTT configurado | 20 s | Cliente do firmware |
| Tentativa de reconexão | 3 s de referência | Firmware |
| Timeout da medição ECHO | 30.000 microssegundos | Firmware |
| Confirmação de ocupação | 10 s | Backend |
| Confirmação de vacância física | 120 s | Backend |
| Confirmação de vacância demonstrativa | 15 s no inicializador | Backend em modo separado |
| Validade de leitura antecipada da placa | 30 s | Backend |
| Ausência de mensagem do sensor | 45 s | Backend |
| Heartbeat do leitor de câmera | 10 s de referência | Leitor Python |
| Ausência de comunicação do leitor | 45 s | Backend |
| Leituras OCR consecutivas | 2 | Leitor Python |
| Intervalo mínimo entre rodadas de OCR | 0,7 s, sujeito ao processamento | Leitor Python |
| Reenvio da mesma placa no mesmo ponto | Intervalo de referência de 20 s após envio bem-sucedido | Leitor Python |

Esses valores não representam uma latência garantida do conjunto. O tempo de captura, OCR, rede e execução também participa do fluxo. As contagens de ocupação e vacância são parâmetros de operação, sujeitos a avaliação e ajuste justificado; não foram escolhidas para demonstrar uma precisão estatística dos sensores.

## 7. O que o firmware faz

O firmware é individual por vaga. Ele configura os GPIO, conecta o Wi-Fi, conecta o MQTT, mede a distância e compara com o limiar. Uma mudança é aceita após cinco leituras concordantes. Não existe calibração automática da vaga vazia na inicialização.

Ele publica mudanças e republica o estado conhecido a cada 15 s. Se a conexão cair, tenta restabelecê-la. Também configura um **Last Will**, uma mensagem que o broker pode distribuir quando detecta uma desconexão anormal.

A detecção de desconexão não é necessariamente instantânea: depende da conexão e dos temporizadores. Por isso, o servidor também observa o tempo desde a última mensagem.

Ausência persistente de eco gera uma indicação de erro. Isso é mais conservador que usar uma distância artificialmente grande e declarar a vaga vazia. O sistema precisa de um eco válido para distinguir as condições configuradas no ensaio.

### 7.1 O conteúdo de uma mensagem MQTT

Tópico de exemplo: `parking/A/A-02`.

```json
{
  "deviceId": "esp32-A-02",
  "status": "occupied",
  "valid": true,
  "distanceCm": 35.4,
  "uptimeMs": 54000,
  "rssi": -55,
  "thresholdCm": 60,
  "seq": 12
}
```

| Campo | Significado |
| --- | --- |
| `deviceId` | Identificador esperado do nó, como `esp32-A-02` |
| `status` | `occupied`, `vacant`, `error` ou `offline` |
| `valid` | Indicação de validade da leitura usada pelo firmware |
| `distanceCm` | Distância informada pelo dispositivo; em erro pode ser nula |
| `uptimeMs` | Tempo desde a inicialização da placa; não é um horário de calendário |
| `rssi` | Intensidade recebida do sinal Wi-Fi, útil ao diagnóstico |
| `thresholdCm` | Limiar configurado para interpretar presença |
| `seq` | Contador de publicação, usado como informação de diagnóstico |

O servidor confere o tópico, o setor, a existência da vaga e a identidade esperada. Para `occupied` ou `vacant` no modo físico, exige `valid=true` e distância numérica positiva até 600 cm. **Esse limite de formato não comprova alcance físico de seis metros do sensor adquirido.**

Mensagens muito grandes, JSON inválido, tópico incompatível ou identidade divergente são descartados. O contador `seq` não implementa, por si só, deduplicação ou proteção contra repetição maliciosa. Ele é telemetria nesta versão.

### 7.2 Retenção e garantia de entrega

O firmware publica seus estados sem retenção. O servidor também ignora mensagens marcadas como retidas recebidas na assinatura do modo físico, para não autorizar uma vaga a partir de informação antiga.

As publicações usuais desse cliente PubSubClient utilizam QoS 0. Não existe garantia de entrega de cada mudança isolada. O heartbeat e a republicação após reconexão ajudam a reconciliar o estado conhecido, mas não devem ser apresentados como prova de que nenhuma mensagem pode se perder. O Last Will é configurado separadamente com QoS 1.

O broker embarcado não funciona como banco de recuperação dos tickets. Essa responsabilidade é do SQLite.

## 8. Como funciona a leitura de placas

O OpenCV abre a webcam e captura os quadros. O processo seleciona o ponto fixo ou os recortes configurados e fornece a imagem ao EasyOCR. O leitor procura combinações de caracteres compatíveis com o padrão aceito, normaliza letras e números e evita algumas palavras do cabeçalho das placas, como BRASIL e MERCOSUL.

São necessárias duas leituras consecutivas iguais antes do envio na configuração padrão. A mesma placa no mesmo ponto respeita um intervalo entre envios bem-sucedidos. Uma falha de comunicação ou erro retornado não deve ser tratado como confirmação de envio concluído.

O formato aceito é de três letras, um número, um caractere alfanumérico e dois números. Assim, exemplos como `ABC1D23` e `ABC1234` podem passar na validação. **Validar o formato não consulta um cadastro oficial e não prova a existência ou a titularidade do veículo.**

### 8.1 Como a câmera informa o ponto

O campo `local` identifica a origem lógica, não uma posição deduzida autonomamente:

```json
{"placa":"ABC1D23","local":"A-02"}
```

O leitor envia isso para `POST /api/lpr`. Com `local=entrada`, solicita emissão ou recuperação do ticket. Com `local=A-02`, informa a identidade observada nessa vaga.

No modo de regiões, cada recorte possui um `local` configurado. As regiões precisam ser não sobrepostas. Mover a câmera depois da configuração pode quebrar essa associação.

### 8.2 A inteligência artificial utilizada

O reconhecimento é realizado por modelos disponibilizados pelo EasyOCR. A equipe integra e utiliza esses modelos; não apresenta treinamento próprio de uma rede neural ou uma base de placas anotada para este protótipo.

O trabalho de Laroca e colaboradores aparece como referência de reconhecimento de placas na literatura. A implementação atual utiliza OpenCV/EasyOCR, não o detector YOLO daquele artigo. Resultados publicados por outros autores não são a acurácia do nosso leitor.

### 8.3 O que pode prejudicar a leitura

Caracteres pequenos na imagem, reflexo, sombra, desfoque, movimento, inclinação e regiões que capturam mais de uma placa podem produzir leitura ausente ou incorreta. Repetir duas leituras e validar o formato reduz alguns problemas, mas não garante reconhecimento correto.

O heartbeat da câmera indica comunicação e condição informada pelo processo. Não é um indicador de acurácia do OCR. Uma câmera pode comunicar normalmente e ainda não conseguir reconhecer o cartão.

## 9. Banco de dados e recuperação

O banco adotado é **SQLite**, acessado pelo backend por `better-sqlite3`. Ele é um banco relacional em arquivo no disco local do notebook. Os ESP32 enviam mensagens e não abrem o banco diretamente. Os navegadores consultam o servidor; não acessam o arquivo SQLite pela rede.

No inicializador físico, o caminho é:

```text
%LOCALAPPDATA%\SmartParkingPrototipo\smartparking-hardware.db
```

O banco fica fora do pendrive e da pasta extraída da versão do pacote. Assim, atualizar o software não exige substituir esse arquivo. A configuração de execução direta pode utilizar outro caminho por `DB_FILE`; por isso, explicar o contexto do inicializador ao citar o caminho.

### 9.1 As tabelas

| Tabela | Dados mantidos |
| --- | --- |
| `spots` | Identificador, estado, vínculo com ticket e dados da vaga |
| `tickets` | Identificador, placa, situação, entrada e dados do acompanhamento |
| `waiting_queue` | Posição e ticket na fila de espera |
| `operational_state` | Modo e representação do estado recuperável, com vagas, tickets, fila, sequência e informações de confirmações/cache |
| `parking_events` | Tipo do evento, vaga, setor, ticket, duração quando aplicável e instante |
| `hardware_readings` | Origem, dispositivo, vaga quando aplicável, payload aceito e instante de recebimento |

Alguns detalhes do estado são armazenados em JSON nos campos `data`. É uma solução híbrida dentro do SQLite: tabelas consultáveis e uma representação de recuperação. Não apresentar o esquema como se todos os detalhes tivessem sido totalmente normalizados em dezenas de tabelas.

### 9.2 O que é gravado e quais são os limites

O estado de recuperação e suas tabelas de vagas, tickets e fila são gravados em transação. As transições centrais também agrupam suas alterações e eventos. Isso ajuda a manter consistência no banco da instância única.

Uma transação do banco não garante entrega das notificações da rede. Um navegador que caiu precisa reconectar e consultar ou receber o estado vigente. Também não há garantia de recuperação de uma ação que ainda não foi efetivamente gravada antes de uma falha.

A telemetria bruta é limitada às últimas 10.000 mensagens aceitas de MQTT/OCR. O heartbeat do leitor é usado no acompanhamento em memória; não representa armazenamento de todos os quadros da câmera. O sistema não mantém gravação de vídeo nesse banco.

A linha do tempo do ticket no acompanhamento é limitada aos 30 eventos mais recentes no código atual. O histórico operacional `parking_events` é outro registro, conservado no banco. Não confundir a lista curta exibida no aplicativo com todos os eventos da base.

### 9.3 Por que SQLite foi adotado

O recorte é um servidor local, com três nós físicos e implantação simples no notebook. Um arquivo local facilita preparar a bancada e transportar o aplicativo sem instalar um serviço de banco separado. A escolha é adequada a esse recorte; não comprova que a mesma organização terá desempenho suficiente para qualquer estacionamento ou múltiplos servidores.

O processamento usa estruturas em memória para as decisões e grava o estado no SQLite. Portanto, persistência não significa que toda leitura de estado da interface execute uma consulta SQL completa.

### 9.4 WAL, sincronização e backup

O backend configura WAL, `synchronous=FULL` e espera de bloqueio de 5 s. Em linguagem simples, utiliza os mecanismos do SQLite para registrar alterações e controlar as gravações. Isso não cria redundância em outra máquina.

O botão de backup solicita ao backend uma cópia consistente pela API de backup do SQLite. No inicializador, os arquivos ficam na pasta `backups` dentro de `%LOCALAPPDATA%\SmartParkingPrototipo`.

Um banco aberto em WAL pode depender de arquivos auxiliares. Não explicar que basta copiar um `.db` aberto de qualquer jeito e ignorar esses arquivos. Para o procedimento da equipe, utilizar o backup do sistema e manter uma cópia em outro dispositivo. O arquivo operacional deve ficar no disco local, não em compartilhamento de rede.

### 9.5 O que ocorre ao reiniciar

O backend recupera vagas, tickets, fila, sequência e dados auxiliares do estado salvo. Os nós começam sem comprovação atual de conexão; o servidor não declara que uma leitura antiga ainda representa a bancada.

No modo físico, confirmações e vacância pendentes aguardam novas mensagens válidas. A retomada reinicia o intervalo completo, de maneira conservadora. Reservas são preservadas, mas o sensor precisa voltar a comunicar para que o servidor confie na situação física e ofereça vagas.

Trocar o modo ou alterar o mapa de vagas utilizando um banco incompatível provoca uma rejeição de inicialização, em vez de adaptar silenciosamente vínculos para outro pátio. É necessário manter arquivos de banco separados para os modos.

## 10. Indicadores e interpretação correta

| Indicador | Cálculo ou origem | Como explicar |
| --- | --- | --- |
| Total de vagas | Mapa configurado | Três no modo físico padrão |
| Vagas ofertáveis | `free` e sensor recente/válido no modo físico | Não equivale a toda área vazia vista na mesa |
| Reservadas | Estado `reserved` | Vinculadas a tickets, mesmo antes de estacionar |
| Confirmando | Estado `confirming` | Presença ainda em validação temporal |
| Ocupadas fisicamente confirmadas | Estado `occupied` | Ocupações aceitas pela regra |
| Em vacância | Estado `cooldown` | Ainda não liberadas para nova reserva |
| Ocupação percentual exibida | Reservadas + confirmando + ocupadas, sobre o total | Expressa comprometimento das vagas no painel, não apenas contagem de carros parados |
| Permanência média | Média das últimas 500 durações válidas registradas em vacância | Tempo desde a ocupação confirmada até a ausência detectada; não todo o tempo desde a entrada |
| Total de tickets | Contagem de eventos de reserva no banco | Histórico, não somente tickets ativos |
| Realocações do relatório | Contagem de eventos `reassigned` | Mudanças de atribuição registradas por esse evento |
| Presenças transitórias descartadas | Eventos `false_positive` | Aplicação da regra temporal, não taxa de acerto obtida de uma avaliação de sensores |

O contador de realocações de um ticket e o agregado do relatório representam registros de escopos diferentes. O fluxo também pode atualizar o ticket que ocupou uma vaga diferente. Não presumir que qualquer contador visual terá obrigatoriamente o mesmo número que os demais.

Os indicadores mudam com a operação. Os números mostrados durante simulação são resultados do fluxo simulado executado. Não são medições de um estacionamento comercial, nem demonstram economia de tempo, combustível ou redução de emissões.

## 11. Interfaces e responsabilidades

| Tela | Quem utiliza | Conteúdo principal |
| --- | --- | --- |
| `/` | Operação | Vagas, tickets recentes, estados, indicadores, ocorrências e log |
| `/cancela` | Operador da entrada | Cadastro de placa e exibição do ticket com vaga e link de acompanhamento |
| `/app` | Motorista | Ticket, vaga vigente, situação, aviso de realocação e histórico |
| `/hardware` | Equipe técnica | Sensores, leitores, telemetria, eventos e criação de backup |
| `/demo` | Equipe em modo de simulação | Roteiro controlado; desativado para a operação física |

“Cancela” é o nome da interface de entrada. Não existe um motor ou uma barreira física sendo acionada neste protótipo. O comprovante é apresentado na tela; impressora e leitura de um código de barras real não foram integradas. O desenho visual do comprovante não é evidência de integração com equipamento de impressão ou scanner.

O aplicativo é uma interface web acessada pelo navegador, inclusive no celular. Não exige a instalação de um aplicativo Android ou iOS desenvolvido separadamente.

### 11.1 Atualização por eventos

O painel recebe `state`, `ticket` e `realocacao`, entre outros eventos. O aplicativo acompanha um ticket com `watch-ticket` e recebe `ticket-update`. Ao reconectar, uma nova inscrição permite recuperar a visão atual do ticket.

O uso de eventos evita recarregar a página para mostrar uma realocação. Algumas consultas de indicadores e diagnóstico continuam sendo periódicas por HTTP. Portanto, não dizer que o projeto inteiro elimina qualquer consulta periódica.

O tempo real aqui é atualização orientada a eventos enquanto a conexão está disponível. Não existe uma garantia de tempo real rígido com prazo máximo formalmente medido para todas as condições.

### 11.2 Principais contratos HTTP para perguntas técnicas

| Método e rota | Responsabilidade |
| --- | --- |
| `GET /api/config` | Informar modo e configuração operacional/diagnóstico |
| `GET /api/spots` | Consultar estado e disponibilidade das vagas |
| `GET /api/vagas/proxima-disponivel?placa=ABC1D23` | Solicitar atribuição de vaga à placa |
| `POST /api/lpr` | Receber identidade e ponto de leitura |
| `GET /api/app/:ticket` | Consultar a visão atual de um ticket |
| `GET /api/tickets` | Consultar resumos para acompanhamento operacional |
| `GET /api/relatorios/ocupacao` | Consultar indicadores |
| `GET /api/hardware` | Consultar sensores e leitores |
| `GET /api/hardware/leituras` | Consultar mensagens recentes aceitas |
| `POST /api/hardware/camera` | Receber a condição informada pelo leitor |
| `GET /api/historico` | Consultar eventos recentes |
| `POST /api/banco/backup` | Criar cópia consistente do banco |

As consultas recentes devolvem até 100 registros no código atual; isso não quer dizer que toda a base tenha somente 100 eventos. Os comandos de geração de sensor, reset e início de simulação são auxiliares e rejeitados na operação física. Não é necessário decorar as rotas; compreender a separação entre consulta, entrada de identidade, presença MQTT e decisão central.

## 12. Falhas e situações especiais

| Situação | Comportamento ou limite atual |
| --- | --- |
| Primeira inicialização, sem mensagens | As vagas não são ofertadas no modo físico |
| Sem eco persistente | Firmware informa erro; servidor não interpreta como ausência de veículo |
| ESP32 desconectado | Last Will e/ou expiração da última mensagem sinalizam indisponibilidade |
| Confirmação em andamento e sensor falha | A contagem é suspensa; nova leitura válida permite reiniciar o intervalo |
| Vacância em andamento e sensor falha | A vaga não é reofertada apenas pelo término do prazo |
| Mensagem repetida com mesmo estado | Não deve criar repetidamente novas ocupações; atualiza diagnóstico e pode ser registrada como telemetria |
| Mesmo veículo lido repetidamente na entrada | Reaproveita o ticket ativo da placa |
| Placa reconhecida depois da ocupação | Pode reavaliar a identidade e realocar |
| Leitor sem identificar caracteres | Presença continua existindo; identidade pode permanecer indefinida ou atribuída à reserva |
| Leitor envia para ponto incorreto | Há risco de associação equivocada; a configuração e o enquadramento precisam de ensaio |
| Navegador fecha ou celular perde rede | Backend continua ativo; interface precisa reconectar para atualizar |
| Backend é encerrado | Não há processamento até reiniciar; estado gravado é recuperável |
| Notebook perde todos os dados do disco | Não existe réplica automática; backup externo é necessário para recuperação |
| Dois nós com mesmo identificador | Configuração incorreta; podem competir pela conexão e informar a mesma vaga |

As atualizações periódicas ajudam na reconciliação, mas não permitem afirmar que todos os eventos físicos intermediários serão reconstruídos se ocorrer uma interrupção. O sistema conhece as mensagens aceitas e o estado salvo, não uma observação contínua garantida do mundo real.

## 13. Segurança, privacidade e recorte de uso

O inicializador físico cria credenciais MQTT e uma chave para endpoints de integração. O firmware usa usuário/senha configurados. O leitor utiliza `x-hardware-key`; o backup também verifica a chave quando configurada.

As credenciais ficam em `%LOCALAPPDATA%\SmartParkingPrototipo\config.json`, fora do pacote e do frontend. O arquivo de configuração real das placas não deve ser distribuído com credenciais.

Esses mecanismos não implementam login de todos os operadores nem autorização completa dos canais gerais e das consultas. O identificador de ticket é previsível e não deve ser tratado como segredo que autentica o usuário. A comunicação da bancada não possui criptografia de transporte configurada.

Para o ensaio, utilizar rede privada e cartões com identificadores fictícios. Em uma implantação com veículos reais, seria necessário tratar os requisitos de acesso, tratamento de dados, retenção e responsabilidade operacional. **Não apresentar o protótipo como conformidade jurídica ou segurança comercial certificada.** A seção de privacidade do artigo orienta a discussão; esta implementação não substitui essa avaliação.

## 14. Como executar e preparar a bancada

1. Confirmar sensor, pinagem, alimentação, adequação do ECHO e conexões sem energia.
2. Executar `atalhos/INICIAR-PROTOTIPO.cmd` e abrir `/hardware`.
3. Conferir o IPv4 do notebook e configurar Wi-Fi, broker, credenciais e identificador de cada ESP32.
4. Compilar e gravar o sketch nas placas; conferir o monitor serial a 115200 e as mensagens aceitas no diagnóstico.
5. Preparar o ambiente de câmera com `scripts/PREPARAR-CAMERA.ps1`, incluindo pacotes e modelos antes da apresentação.
6. Executar `scripts/INICIAR-CAMERA.ps1 -Local A-02` e conferir leitura dos cartões.
7. Abrir entrada, painel e aplicativos dos tickets para o ensaio.

O pacote portátil inclui Node, dependências e telas compiladas para Windows x64. Python, PyTorch, modelos de OCR e ferramentas de programação do ESP32 precisam de preparação separada. O servidor não se torna leitor de webcam apenas porque o Node foi iniciado.

No próprio notebook, utilizar `localhost`. No celular e no ESP32, utilizar o endereço do notebook na rede. Para o celular, por exemplo: `http://IP_DO_NOTEBOOK:3001/app`. O frontend ajusta o host da API ao endereço acessado, mas as portas e a rede precisam estar disponíveis.

O inicializador usa interface de produção nas portas padrão. A opção de portas alternativas de API utiliza o modo de desenvolvimento da interface para aplicar a configuração. O caminho principal da bancada é o padrão API 3000, interface 3001 e MQTT 1883.

## 15. O que foi verificado

| Verificação registrada | Resultado e alcance |
| --- | --- |
| Compilação do backend | Aprovada |
| Tipos e build de produção do frontend | Aprovados |
| `testes/verificar-integracao.mjs` | Nove cenários e 141 asserções aprovados em instância isolada de simulação |
| `testes/verificar-hardware.mjs` | 46 asserções aprovadas por MQTT, HTTP e Socket.IO, com falhas, backup e recuperação |
| `testes/verificar-demo.mjs` | Fluxo completo, realocação, saída, liberação, interrupção e reset aprovados |
| Leitor Python | Sintaxe e três testes de normalização/regiões/transporte aprovados; sem avaliação de imagem física |
| Navegador | Cinco telas conferidas em larguras de computador e celular; navegação dos 13 slides e falas conferida |
| Pacote portátil | Inicialização com runtime incluído e interface compilada conferida |
| Documento Word | Conteúdo técnico sincronizado, estrutura e formatação preservadas na revisão |

**Asserção** é uma checagem automatizada, como verificar se a vaga mudou para o estado esperado. Cento e quarenta e uma asserções não significam cento e quarenta e um carros ou ensaios físicos.

Os testes de integração utilizaram temporizadores reduzidos e bancos temporários próprios. O teste específico do hardware é um teste dos contratos e regras por clientes de protocolo; ele não transforma mensagens de teste em medições de uma sonda real.

### 15.1 O que ainda depende de evidência física

Precisam de ensaio: modelo e revisão dos sensores; compilação/gravação para a placa efetiva; alimentação; alvos; interferência entre as sondas; limiar; enquadramento; leitura correta dos cartões; iluminação; estabilidade da rede e comportamento conjunto.

Não existem, nesta revisão, taxas próprias de acerto do OCR, matriz de classificação dos sensores, latência física máxima garantida, avaliação de usabilidade com participantes ou medidas de redução de tempo de busca.

Se a banca perguntar um resultado não medido, explicar o que foi verificado e o que seria necessário para medir a questão. Não substituir a ausência de medição por um percentual inventado.

## 16. Como apresentar o ensaio físico

O ponto central do ensaio é demonstrar uma decisão do sistema a partir de duas entradas independentes: presença e identidade.

| Momento | Ação | O que observar |
| --- | --- | --- |
| Preparação | Manter vagas sem alvo próximo, com eco válido do fundo | Três sensores disponíveis; câmera comunicando na A-02 |
| Entrada 1 | Cadastrar ABC1D23 | Ticket atribuído à A-01 |
| Entrada 2 | Cadastrar DEF2G34 | Ticket atribuído à A-02 |
| Presença breve | Introduzir e retirar o alvo da A-01 antes de confirmar | Reserva preservada e evento transitório |
| Conflito | Levar ABC1D23 com seu alvo à A-02 | Presença e placa recebidas; confirmação em andamento |
| Decisão | Aguardar a confirmação | ABC1D23 associado à A-02; DEF2G34 recebe alternativa |
| Acompanhamento | Observar os dois apps | Mudança sem recarregar a página |
| Saída | Retirar alvo da A-02 | Ticket encerrado por vacância da vaga e contagem de liberação |
| Dados | Abrir diagnóstico e histórico | Mensagens recebidas, eventos e criação de backup |

Não trocar a câmera de ponto e continuar declarando que ela observa A-02. Se mudar o enquadramento ou o ponto, a configuração precisa acompanhar a mudança.

O prazo físico de vacância é de dois minutos. Planejar esse tempo na defesa: pode-se mostrar a contagem e continuar a explicação enquanto ela avança. Se usar o modo separado de simulação como contingência, identificar a origem das entradas e a aceleração temporal.

---

# Parte II — Perguntas de aprofundamento para a banca

Estas respostas são referências conceituais para estudo. Cada integrante deve conseguir explicá-las com suas palavras e relacioná-las ao fluxo demonstrado.

## 17. Perguntas sobre a proposta

### Qual problema específico o sistema resolve?

Mantém uma atribuição de vaga ligada ao ticket e trata a mudança causada por outra ocupação identificada. O foco é organizar disponibilidade e orientação, sem afirmar resolver todos os problemas de trânsito ou ampliar fisicamente a capacidade do estacionamento.

### O que diferencia o projeto de mostrar vagas livres?

O vínculo por ticket e a atualização da atribuição diante de conflito, por realocação ou fila. A comparação é feita com o recorte da literatura estudada, não com todos os produtos existentes.

### A solução garante que ninguém ocupará a vaga reservada?

Não existe impedimento físico. O sistema registra o vínculo e trata a ocupação observada segundo presença e identidade disponíveis. Sem identificação suficiente, um conflito pode passar sem reconhecimento.

### A equipe comprovou que reduz trânsito e tempo de procura?

Esses são benefícios potenciais da organização proposta. A revisão atual verifica contratos e comportamentos do software, sem um estudo de campo que quantifique esses efeitos.

### Por que usar Design Science Research?

Porque o trabalho parte de um problema prático, constrói um artefato e avalia seu comportamento. Explicar as etapas realmente realizadas e a diferença entre avaliação computacional e avaliação física.

## 18. Perguntas sobre decisões técnicas

### Por que três ESP32, em vez de um único?

Para manter um nó independente por vaga na arquitetura adotada, com identificadores e leitura local próprios. Isso favorece a organização distribuída da bancada. Não é uma impossibilidade técnica usar outra topologia.

### Por que não fazer tudo só com a câmera?

O projeto separa presença e identidade. Uma leitura de placa pode falhar mesmo quando há alvo presente, e o ultrassom não informa a identidade. A integração preserva essas responsabilidades, embora continue dependendo de ensaio para avaliar sua qualidade real.

### Por que MQTT para os ESP32?

Ele organiza comunicação por publicação e assinatura, com tópicos por vaga e um broker central. O firmware publica o estado e o backend consome o contrato. A escolha simplifica a organização dos nós; não significa que HTTP seja incapaz de transportar uma leitura.

### Por que a câmera usa HTTP?

O processo no notebook já produz uma identificação estruturada e faz uma solicitação à API com placa e ponto. Essa API executa as regras centrais. O leitor não precisa acessar diretamente o banco.

### O sistema usa YOLO?

A implementação atual usa OpenCV e EasyOCR. O artigo de Laroca é referência da literatura de placas, não o código do detector adotado pelo protótipo.

### O sistema foi treinado pela equipe?

O leitor integra modelos disponíveis do EasyOCR. Não foi apresentada uma etapa de treinamento próprio ou uma base de placas anotada criada pela equipe.

### Uma webcam reconhece todos os carros automaticamente?

Na configuração de referência ela observa A-02, com entrada manual. O modo de regiões depende de pontos visíveis e legíveis no enquadramento. Não há rastreamento automático de todas as vagas.

### E se a mesma placa for lida várias vezes?

O leitor possui intervalo entre envios por placa e ponto. O servidor reaproveita um ticket ativo da placa na entrada. Isso não equivale a deduplicar qualquer evento arbitrário de todos os canais.

### Os cinco ciclos e os dez segundos são a mesma coisa?

Não. O filtro local exige leituras concordantes para comunicar uma mudança. O servidor aplica outro intervalo, de operação, para confirmar a ocupação. Os tempos se encadeiam com o transporte e processamento.

### Por que o limiar é 60 cm?

É o valor inicial parametrizado para ensaio, não uma distância universal ou resultado de uma calibração automática. O arranjo físico, a faixa útil e o alvo precisam justificar o limiar final.

### O sensor distingue um carro de qualquer objeto?

Ele mede distância ao alvo. Um objeto que produza eco e permaneça na condição configurada pode ser interpretado como presença. O temporizador não transforma o ultrassom em um classificador de veículos.

### As mensagens têm entrega garantida?

As publicações usuais do firmware usam QoS 0. Reenvio periódico e reconexão ajudam a reconciliar o estado, mas não garantem registro de toda mudança física intermediária. O sistema não foi apresentado como operação sem perdas em qualquer rede.

### É um sistema de tempo real rígido?

As telas recebem eventos para atualização sem recarga. Não há uma garantia formal de prazo máximo em todas as condições de rede, OCR e processamento. Para defender uma latência, seria necessário apresentar medições do cenário avaliado.

## 19. Perguntas sobre regras e situações de borda

### Se outra pessoa ocupar a vaga, quem muda de lugar no aplicativo?

Quando há ticket ativo para o ocupante, ele é associado à vaga efetivamente usada. O titular prejudicado recebe outra alternativa, ou entra na fila. Isso atualiza a orientação; o sistema não desloca fisicamente o veículo.

### O que acontece se a placa reconhecida não tiver ticket?

Uma identidade diferente pode reconhecer o conflito e permitir realocar o titular da reserva. A ocupação permanece registrada com a placa observada, sem emissão automática de um novo ticket para o ocupante.

### E se a câmera não reconhecer nada?

A presença continua sendo processada. A associação pode recair sobre o titular da reserva; nesse caso, não se comprova que outro veículo tomou a vaga. É uma limitação explícita.

### A fila é para todos que chegam quando está cheio?

A fila atual atende o ticket que perdeu uma reserva sem alternativa. Novas entradas sem vaga ofertável recebem indicação de indisponibilidade. Não há uma fila geral de admissão do portão implementada.

### O que acontece com uma reserva de um motorista que nunca estaciona?

Uma leitura de vaga vazia não cancela automaticamente uma reserva, pois o motorista pode estar a caminho. Não há regra automática de expiração de reserva implementada. Uma evolução operacional precisa definir esse tratamento.

### Pode haver lotação no software com vagas vazias na bancada?

Sim, se as vagas estiverem reservadas, em confirmação, em vacância ou sem leitura confiável. Por isso, ausência de vaga ofertável não deve ser interpretada como comprovação de que todos os espaços têm um veículo parado.

### Como tratar duas solicitações de entrada quase simultâneas?

A decisão é síncrona na instância única, e a vaga é vinculada durante o processamento. As gravações usam transações. Isso não significa coordenação automática entre dois backends diferentes usando estados em memória independentes; essa implantação não foi implementada como arquitetura distribuída.

### A saída ocorre quando o carro deixa o estacionamento?

A saída registrada é a ausência confirmada pelo sensor da vaga ocupada. O protótipo não acompanha automaticamente a passagem por um portão externo de saída.

### O mapa do fundo da apresentação representa a bancada?

O cenário decorativo dos slides está identificado como ilustrativo. Seus contadores não são inventário de sensores. A configuração física real tem três vagas; a simulação lógica tem 36.

## 20. Perguntas sobre dados, segurança e resultados

### Por que SQLite em vez de um servidor de banco separado?

O recorte utiliza uma instância local e busca uma preparação simples do notebook. SQLite oferece persistência em arquivo e transações. A escolha não demonstra capacidade irrestrita, replicação ou adequação a qualquer carga comercial.

### O que fica em memória e o que fica persistido?

As decisões usam estruturas em memória, sincronizadas com estado recuperável no SQLite. Tickets, vínculos, fila e sequência retornam após reinício a partir do que foi salvo. A saúde atual dos sensores precisa de nova comprovação ao vivo.

### Se desligar o notebook, perde tudo?

O estado efetivamente gravado é recuperável no próximo início, enquanto o arquivo de banco estiver íntegro. Não há continuidade de processamento durante o desligamento nem réplica automática em outro computador. Backups externos protegem contra perda do disco.

### O backup restaura automaticamente sozinho?

O sistema cria uma cópia consistente; não existe restauração automática ou failover para outro servidor. A recuperação de um backup exige um procedimento controlado com o serviço encerrado.

### O sistema cumpre integralmente todos os requisitos de segurança?

Existem credenciais de integração configuráveis, mas não autorização completa por usuário, criptografia de transporte ou autenticação de todos os canais. A bancada utiliza rede privada e identificadores fictícios. Explicar esses limites sem atribuir uma certificação inexistente.

### O código do ticket comprova a identidade do motorista?

Ele identifica um registro operacional. Não há validação documental da pessoa. Como o código é previsível e consultas/canais não têm autorização completa, ele não deve ser tratado como credencial secreta suficiente para uso público.

### A permanência média é o tempo desde a entrada?

Não. É baseada nas durações das últimas 500 vacâncias com duração válida, desde a ocupação confirmada da vaga. O deslocamento e o intervalo inicial de confirmação ficam fora dessa duração.

### O que os testes de 141 e 46 asserções demonstram?

As verificações conferem respostas e transições esperadas do software em cenários definidos. A primeira suíte é de regressão do núcleo; a segunda enfatiza contratos do modo físico e recuperação. Não equivalem a quantidade de veículos reais, precisão do OCR ou estabilidade elétrica das peças.

### Que avaliação ainda permitiria afirmar precisão e desempenho?

Um protocolo com cenários e condições definidos, observações de referência, repetições, erros registrados e métricas. Para OCR, comparar identificações com placas conhecidas; para presença, comparar o estado informado com a condição observada; para latência, registrar instantes nas etapas relevantes. Relatar as condições e o tamanho da avaliação, em vez de declarar um percentual isolado.

### O que seria necessário para ampliar a operação?

Instrumentar as vagas desejadas, garantir cobertura de identidade onde necessária, cadastrar o mapa, avaliar a rede e a alimentação e testar a carga. Para uma implantação pública, também seriam necessários mecanismos completos de acesso, retenção, monitoramento, continuidade, manutenção e regras para ocorrências não contempladas. Configurar 36 identificadores no software não comprova esses requisitos físicos e operacionais.

### Como responder quando a equipe não mediu o que foi perguntado?

Delimitar a resposta: explicar o mecanismo existente, indicar a evidência disponível e dizer qual ensaio falta para sustentar a afirmação pedida. Isso demonstra domínio do escopo. Não improvisar números, recursos ou testes inexistentes.

---

# Parte III — Conteúdo dos slides e falas auxiliares

**Regra para todos os slides:** o campo “Conteúdo do slide” corresponde à apresentação. A “Fala auxiliar” é um norte de explicação, não a fala obrigatória de quem apresenta. Os esclarecimentos de estudo ajudam a responder perguntas e não precisam ser todos verbalizados durante a exposição.

| Integrante | Slides | Responsabilidade |
| --- | --- | --- |
| Yanne | Capa e 01–03 | Abertura, contexto, objetivos e método |
| Leandro | 04–08 e ensaio | Componentes, arquitetura, banco, contratos, realocação e fluxo |
| Paulo | 09–12 | Verificações, limitações, contribuição e referências |

## Slide CAPA — Sistema de Alocação Dinâmica de Vagas via IoT

**Responsável:** Yanne.

### Conteúdo do slide

Trabalho de Conclusão de Curso · Engenharia da Computação

Sistema de Alocação Dinâmica de Vagas via IoT

Sensores em tempo real integrados à cancela, identificação por placa (LPR), realocação automática e orientação ao motorista, da entrada à saída.

LEANDRO KLAUS SANTOS LIMA · PAULO YGOR ANDRADE OLIVEIRA · YANNE PORTELA OSÓRIO

UNINORTE · 2026 · Orientadora: Márcia Priscila Pimentel da Silva

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Apresente o nome do trabalho, a equipe e a orientadora. Organize a ideia inicial em três elementos: uma vaga observada, um veículo identificado e uma indicação que pode mudar. Mostre que a pesquisa integra essas informações para acompanhar o ticket. Faça a transição para o problema que justifica essa integração.

**Ideias que devem aparecer na explicação:**

- Identificação do trabalho e da equipe.
- O sistema relaciona presença, identidade e atribuição.
- Como os assuntos serão divididos entre os integrantes.

**Esclarecimento para perguntas da banca:** A capa anuncia a arquitetura. A quantidade de periféricos, as condições de ensaio e os resultados precisam ser explicados nos slides seguintes.

---

## Slide 01 — O Problema

**Responsável:** Yanne.

### Conteúdo do slide

- **21 DIAS/ANO** — é o que o morador de capital brasileira perde no trânsito — cerca de 2 h por dia a caminho do trabalho, da escola ou das compras Fonte: CNDL/SPC Brasil · Pesquisa Mobilidade Urbana 2022 [1]

- **52 %** — dos brasileiros já desistiram de comprar em um estabelecimento por falta de estacionamento Fonte: CNDL/SPC Brasil/Sebrae · Impactos da Mobilidade Urbana no Varejo [2]

- **1.071.465** — vagas de estacionamento em 658 shoppings no Brasil, que recebem 471 milhões de visitas por mês Fonte: Abrasce · Censo Brasileiro de Shopping Centers [3]

- **1.042.973** — veículos em Manaus ao fim de 2025 — 79% da frota do Amazonas, cerca de 1 veículo para cada 2,2 habitantes Fonte: Detran-AM, via Em Tempo [5]

- As "luzes de teto" atuais são passivas: indicam se há vaga, mas não reservam nem direcionam o motorista.

- E se alguém ocupa a vaga que ele viu livre, ele recomeça do zero .

- O problema é de demanda , não de obra: a frota de Manaus cresceu 119% em uma década , enquanto a população cresceu 27% [5] — reflexo da substituição do transporte coletivo pelo individual documentada pelo Ipea. [4]

**Fontes ou notas visíveis no slide:** FONTES: [1] CNDL/SPC Brasil/Sebrae, Pesquisa Mobilidade Urbana 2022 · [2] CNDL/SPC Brasil/Sebrae, Impactos da Mobilidade Urbana no Varejo · [3] Abrasce, Censo Brasileiro de Shopping Centers · [5] Detran-AM / IMMU, em "Frota de 1,3 milhão de veículos pressiona trânsito e desafia mobilidade em Manaus" ( Em Tempo ) — lista completa no slide 12.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Use os dados como contexto de mobilidade e estacionamento, sempre ligados às fontes indicadas. Depois, afunile o problema: saber que uma vaga está livre não mantém uma atribuição ao motorista durante o deslocamento. Um exemplo simples de alguém chegar a uma vaga já ocupada ajuda a conectar o contexto amplo ao problema específico do trabalho.

**Ideias que devem aparecer na explicação:**

- Contexto apresentado pelas pesquisas e seus períodos de referência.
- Diferença entre informar disponibilidade e manter uma atribuição.
- Por que um conflito de ocupação exige atualizar a orientação.

**Esclarecimento para perguntas da banca:** Os números são de fontes externas e dos períodos citados, não resultados do Smart Parking. O texto sobre demanda deve ser explicado como o recorte de gestão escolhido, sem concluir que obras ou outros fatores de mobilidade sejam irrelevantes. A comparação com sinalização passiva não caracteriza todos os produtos de estacionamento existentes.

---

## Slide 02 — Objetivos do trabalho

**Responsável:** Yanne.

### Conteúdo do slide

- Objetivo geral: integrar presença, identidade e alocação para manter a orientação ao motorista.

- Detectar: presença por ESP32 e identidade por leitura de placa.

- Decidir: confirmação temporizada, realocação e fila FIFO.

- Acompanhar: entrada, painel e aplicativo atualizados em tempo real.

- Preservar: tickets, vínculos e histórico em banco local.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Comece pelo objetivo geral e depois relacione cada verbo a uma responsabilidade do sistema. Detectar corresponde aos periféricos; decidir corresponde ao servidor; acompanhar corresponde às interfaces; preservar corresponde ao banco. Essa organização ajuda a mostrar que os objetivos se traduzem em partes observáveis da implementação.

**Ideias que devem aparecer na explicação:**

- Objetivo geral em uma ideia.
- Objetivos específicos associados às camadas.
- Como verificar se cada objetivo foi atendido.

**Esclarecimento para perguntas da banca:** Não transformar o objetivo em um resultado de desempenho. Integração e realocação implementadas não comprovam, por si só, redução mensurada de tempo de busca.

---

## Slide 03 — Método e recorte do protótipo

**Responsável:** Yanne.

### Conteúdo do slide

- Etapas: requisitos, arquitetura, implementação e verificação do artefato.

- Bancada física: A-01, A-02 e A-03, com um ESP32 e sensor por vaga.

- Identificação: webcam fixa na A-02; entrada cadastrada pelo operador.

- Modo separado: 36 vagas lógicas para simulação de fluxo e lotação.

- Evidências: distinguir asserções de software de medições físicas.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Explique a sequência de pesquisa com palavras simples: definir o problema, projetar, implementar e verificar o artefato. Em seguida, delimite os dois cenários. A bancada de referência possui três vagas, enquanto a simulação permite exercitar fluxo e lotação em 36 vagas. Encerre distinguindo teste de regra computacional de medição em periférico real.

**Ideias que devem aparecer na explicação:**

- O que é o artefato desenvolvido.
- Por que existem cenários físico e simulado separados.
- Que evidência pertence a cada nível de avaliação.

**Esclarecimento para perguntas da banca:** Ao dizer que a bancada utiliza três nós, não afirmar que sua montagem foi avaliada se o ensaio ainda não ocorreu. Leandro assume os detalhes técnicos a partir do slide seguinte.

---

## Slide 04 — Sensoriamento e Identificação

**Responsável:** Leandro.

### Conteúdo do slide

- **Presença na vaga:** Sensoriamento ultrassônico identifica a presença de um veículo e alimenta o estado da vaga.

- **ESP32 + Wi-Fi:** Três nós independentes: A-01, A-02 e A-03; um ESP32 e sensor em cada vaga.

- **Identificação por placa:** Webcam fixa na A-02 com OCR; entrada cadastrada pelo operador. Regiões da imagem são uma alternativa configurável.

- **Comunicação MQTT:** Estado, validade, distância e identificação do dispositivo. Sem eco gera erro; heartbeat a cada 15 s.

- **Confirmação inteligente:** Presença breve é descartada. A ocupação é confirmada após o intervalo configurado.

- **Atualização em tempo real:** O backend reúne presença e identidade para atualizar reservas, painel e aplicativo.

**Fontes ou notas visíveis no slide:** ARQUITETURA: o sensor informa presença; a identificação informa o veículo; o servidor aplica as regras de alocação e realocação. ESP32 [15]; MQTT [12].

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Explique uma vaga de cada vez: a sonda mede distância, o ESP32 interpreta e transmite, e a câmera informa identidade no ponto configurado. Relacione o filtro local à estabilidade da leitura, sem confundi-lo com a confirmação do servidor. Mostre por que a configuração com uma webcam fixa na A-02 permite demonstrar o conflito nesse ponto e exige entrada manual no roteiro recomendado.

**Ideias que devem aparecer na explicação:**

- Um ESP32 e sensor por vaga; identificadores distintos.
- Presença não é a mesma informação que placa.
- Alcance real da única webcam e dos recortes opcionais.

**Esclarecimento para perguntas da banca:** O modelo/revisão das sondas não foi comprovado pela aparência. Respeitar zona cega e testar o alvo. O GPIO 18 não recebe diretamente ECHO de 5 V quando essa é a interface do sensor.

---

## Slide 05 — Arquitetura Tecnológica

**Responsável:** Leandro.

### Conteúdo do slide

- **Hardware:** Três ESP32 e três sensores; webcam USB fixa na A-02, conectada ao notebook.

- **Mensageria:** MQTT — padrão OASIS e ISO/IEC 20922 [12] ; broker aedes embarcado no processo Node.js.

- **Backend:** Node.js + NestJS (TypeScript): alocação, confirmação de ocupação, realocação e fila.

- **Tempo Real:** WebSocket (RFC 6455 [13] ) atualiza o painel e o app do motorista sem recarregar.

- **Estado & Dados:** SQLite local: tickets, vagas, fila, eventos, telemetria e recuperação de estado; backup consistente.

- **Frontend:** Next.js / React : painel, cancela e app do motorista.

**Fontes ou notas visíveis no slide:** POR QUE MQTT E NÃO HTTP: o MQTT é um protocolo publish/subscribe leve, projetado para dispositivos restritos e redes instáveis (M2M/IoT), padronizado pela OASIS e publicado como ISO/IEC 20922:2016 [12] . O WebSocket [13] resolve outro problema: empurrar o estado do servidor para o navegador e para o celular sem polling . O uso de MQTT com sensores de vaga já aparece na literatura nacional [7] .

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Percorra a arquitetura acompanhando um dado. Primeiro, uma presença sai do ESP32 por MQTT, chega ao broker e ao backend e modifica a vaga. Depois, acompanhe a placa, produzida no Python e enviada por HTTP. Una os dois caminhos na decisão do servidor e explique a persistência no SQLite e a atualização das telas por Socket.IO.

**Ideias que devem aparecer na explicação:**

- Papel do broker, backend e leitor Python.
- Por que os protocolos têm responsabilidades diferentes.
- O que é persistido e como a interface acompanha a decisão.

**Esclarecimento para perguntas da banca:** O leitor não grava diretamente no SQLite. O frontend não decide a alocação. WebSocket é o transporte configurado; Socket.IO é a biblioteca de eventos utilizada. O diagnóstico técnico complementa as três interfaces operacionais.

---

## Slide 06 — Contrato e segurança da leitura

**Responsável:** Leandro.

### Conteúdo do slide

- MQTT: dispositivo, vaga, status, validade e distância; tópico validado.

- Presença: cinco leituras no firmware e 10 s de confirmação no servidor.

- Vacância: 120 s antes de reofertar a vaga, com comunicação válida.

- Falha: sem eco ou sem mensagem recente, não oferecer a vaga.

- Recuperação: preservar tickets e aguardar leitura ao vivo após reinício.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Apresente o contrato como um acordo entre dispositivo e servidor: qual nó publicou, para qual vaga e com qual leitura. Separe três proteções: validação de mensagem, confirmação temporal e observação da comunicação. Use a situação de perda de eco para mostrar que falha não vira vaga livre. Relacione a recuperação de dados à necessidade de reconfirmar o estado físico depois de um reinício.

**Ideias que devem aparecer na explicação:**

- Campos mínimos e validação do tópico.
- Cinco leituras locais, 10 s de ocupação e 120 s de vacância.
- Falha, pausa das contagens e retomada por leitura ao vivo.

**Esclarecimento para perguntas da banca:** O título segurança da leitura trata da consistência do dado e de seus controles. Não equivale a autenticação completa dos usuários, criptografia de transporte ou entrega garantida de todas as mensagens.

---

## Slide 07 — Placa, Vaga Ocupada e Realocação

**Responsável:** Leandro.

### Conteúdo do slide

- Ocorrência operacional: um veículo estaciona na vaga reservada de outro cliente .

- O sensor espera 10 s , a câmera identifica a placa (LPR) e o sistema atualiza os dois lados: quem parou vê no app a vaga onde está; o dono da reserva é realocado para a vaga livre mais próxima .

- Se houver disponibilidade, realocação imediata. Com o pátio lotado, o cliente entra na fila e recebe a próxima que liberar.

- Gestão de disponibilidade: realocação quando há vaga livre e fila organizada para a próxima liberação quando o pátio está cheio.

**Fontes ou notas visíveis no slide:** LACUNA QUE ATACAMOS: os trabalhos brasileiros examinados [7] [8] [9] detectam e informam a ocupação, não detalham, nas análises deste projeto, o caso de a vaga atribuída ser tomada por outro veículo. Nossa contribuição é exatamente esse tratamento: identificação por placa [10] + realocação automática em tempo real, mantendo a orientação ao cliente.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Conduza o exemplo com os dois tickets: ABC1D23 recebe A-01 e DEF2G34 recebe A-02. Quando o primeiro veículo ocupa A-02 com identidade reconhecida, mostre qual vínculo passa a representar a ocupação e qual motorista precisa de alternativa. Depois, explique a fila quando não há vaga ofertável. A lógica fica mais clara se cada mudança responder a uma pergunta: quem está ali, quem perdeu a reserva e qual alternativa existe?

**Ideias que devem aparecer na explicação:**

- Comparação entre ocupante identificado e titular da reserva.
- Atualização dos dois tickets quando o ocupante possui ticket ativo.
- Realocação ou fila conforme disponibilidade.

**Esclarecimento para perguntas da banca:** A espera de 10 s é do backend, depois da presença filtrada; a câmera pode identificar antes, durante ou depois. Se o ocupante não possuir ticket, não existe segundo aplicativo a atualizar para ele. Sem identidade, um conflito pode não ser reconhecido.

---

## Slide 08 — Ensaio do fluxo integrado

**Responsável:** Leandro.

### Conteúdo do slide

- Conferir: três sensores disponíveis no diagnóstico.

- Entrada: cadastrar ABC1D23 → A-01 e DEF2G34 → A-02.

- Conflito: levar o cartão ABC1D23 à A-02 e confirmar presença + identidade.

- Resposta: atualizar a vaga de DEF2G34 automaticamente no app.

- Saída: vacância, histórico e backup. Relatar os resultados realmente observados.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Descreva e execute o que puder ser efetivamente observado. Comece no diagnóstico para demonstrar que as entradas vêm dos dispositivos. Apresente os tickets, provoque o conflito na A-02 e acompanhe a consequência no app. Mostre os registros que sustentam a explicação. Se precisar usar a simulação, identifique a origem controlada das entradas e o uso de outro modo.

**Ideias que devem aparecer na explicação:**

- Origem física das mensagens e cadastro dos tickets.
- Identificação e presença produzindo uma decisão visível.
- Histórico, saída e tempo de vacância observado.

**Esclarecimento para perguntas da banca:** Não começar a narrativa pelo resultado antes de conferir as mensagens. A configuração recomendada não comprova reconhecimento visual da A-01 ou A-03. O prazo físico de vacância não é o tempo acelerado da simulação.

---

## Slide 09 — Verificações de software

**Responsável:** Paulo.

### Conteúdo do slide

- Regressão: nove cenários e 141 asserções do núcleo operacional.

- Integração: clientes MQTT/HTTP e atualização por Socket.IO.

- Falhas: erro de sensor, desconexão e suspensão das contagens.

- Persistência: recuperação de tickets e fila após reinício; backup íntegro.

- Alcance: verificação do software; não representa acurácia medida do sensor ou OCR.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Organize os resultados pelo que foi checado: regras do núcleo, comunicação entre componentes, tratamento de falhas e recuperação de dados. Explique asserção como uma verificação automatizada de uma condição esperada. Depois, indique o alcance: houve execução de clientes e testes computacionais; isso não mede precisão do ultrassom nem acerto de placas capturadas pela câmera.

**Ideias que devem aparecer na explicação:**

- Nove cenários e 141 asserções do núcleo.
- Verificação adicional do modo físico e recuperação.
- Diferença entre contrato verificado e precisão de periférico medida.

**Esclarecimento para perguntas da banca:** O slide apresenta a suíte de 141 asserções. Para aprofundar, o relatório também registra 46 asserções no teste específico do modo físico. Não somar esses números e apresentá-los como ensaios independentes em veículos reais.

---

## Slide 10 — Limitações e cuidados

**Responsável:** Paulo.

### Conteúdo do slide

- Cobertura: uma webcam fixa identifica o ponto configurado.

- Sem identidade: a presença pode ser associada ao titular da reserva.

- Montagem: revisão do sensor, zona cega, alvo e interferência precisam de ensaio.

- Acesso: rede privada e placas fictícias; sem autorização completa por usuário.

- Resultados: benefícios de circulação e desempenho comercial não foram medidos.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Trate os limites como fronteiras conhecidas do artefato. Explique primeiro a cobertura de imagem, depois o que ocorre sem identidade e, em seguida, os cuidados físicos e de acesso. Relacione cada limite a uma avaliação ou evolução necessária. Isso mostra domínio do sistema e evita atribuir ao trabalho capacidades que não foram verificadas.

**Ideias que devem aparecer na explicação:**

- O que a câmera fixa consegue observar.
- Quais dados podem faltar e como isso afeta a decisão.
- Que avaliações físicas e controles de acesso continuam necessários.

**Esclarecimento para perguntas da banca:** Não prometer conformidade integral, cobertura visual de todo o pátio ou benefício quantitativo não medido. Se os ensaios físicos tiverem sido concluídos posteriormente, relatar seus dados concretos e condições.

---

## Slide 11 — Conclusão e contribuição

**Responsável:** Paulo.

### Conteúdo do slide

- Contribuição: relacionar presença, identidade e ticket para atualizar a orientação.

- Implementação: três nós físicos configuráveis e interfaces em tempo real.

- Regras: confirmação, realocação e fila sobre o mesmo núcleo operacional.

- Dados: SQLite com recuperação de estado, histórico, telemetria e backup.

- Validação: evidências computacionais e roteiro físico com alcance explícito.

**Fontes ou notas visíveis no slide:** SMART PARKING · TCC · Protótipo físico e verificação de software. Detalhes e referências no artigo e no guia do protótipo.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Retome o objetivo e mostre o encadeamento entre as partes: presença, identidade, ticket e atualização da orientação. Destaque o que o artefato implementa e o que a verificação computacional sustenta. Finalize delimitando o passo de avaliação física e as evoluções possíveis, sem transformar possibilidades em resultados já obtidos.

**Ideias que devem aparecer na explicação:**

- Como a contribuição responde ao problema inicial.
- Qual integração foi implementada e verificada.
- Qual é o alcance da conclusão.

**Esclarecimento para perguntas da banca:** A contribuição é o mecanismo e sua integração no recorte apresentado. Não é uma prova de eficácia comercial, segurança completa ou capacidade ilimitada de expansão.

---

## Slide 12 — Referências

**Responsável:** Paulo.

### Conteúdo do slide

**Fontes brasileiras — o problema e o mercado**

- **[1]** CONFEDERAÇÃO NACIONAL DE DIRIGENTES LOJISTAS (CNDL); SPC BRASIL; SEBRAE. Pesquisa Mobilidade Urbana 2022 . Brasília, 2022. (800 entrevistados nas capitais.)
- **[2]** CNDL; SPC BRASIL; SEBRAE. Impactos da Mobilidade Urbana no Varejo . Brasília. Divulgada em "Pesquisa: estacionamentos rotativos impactam diretamente no resultado das vendas do comércio", SEGS , 31 maio 2022.
- **[3]** ASSOCIAÇÃO BRASILEIRA DE SHOPPING CENTERS (ABRASCE). Censo Brasileiro de Shopping Centers / Números do Setor . São Paulo, 2025.
- **[4]** PEREIRA, R. H. M. et al. Tendências e desigualdades da mobilidade urbana no Brasil I: o uso do transporte coletivo e individual . Texto para Discussão n. 2673. Brasília: Ipea, 2021.
- **[5]** RODRIGUES, P. Frota de 1,3 milhão de veículos pressiona trânsito e desafia mobilidade em Manaus . Portal Em Tempo, Manaus, 2026. (Dados do Detran-AM e do IMMU.)
- **[6]** BRASIL. Ministério dos Transportes. SENATRAN. Estatísticas — Frota de Veículos . Brasília, 2025.

**Estado da arte — pesquisa brasileira em estacionamento inteligente**

- **[7]** CASTRO, M. R. O.; TEIXEIRA, M. A.; NAKAMURA, L. H. V.; MENEGUETTE, R. I. Gerenciamento automático de vagas em estacionamentos baseado em redes de sensores sem fio para ITS . In: I Workshop de Computação Urbana (CoUrb), SBRC. Porto Alegre: SBC, 2017.
- **[8]** NASCIMENTO JUNIOR, G. L.; SOUZA JUNIOR, V.; CEZÁRIO, A. L. O.; BORGES, J. E. V. Sistema de Gerenciamento de um Estacionamento Inteligente utilizando sensores de efeito Hall . Revista Eletrônica de Iniciação Científica em Computação (REIC/SBC), v. 18, n. 2, 2020.
- **[9]** COELHO, E. J.; CARVALHO, I. S.; FERREIRA, T. R. M.; RAMOS, C. A. Vaga Fácil: sistema embarcado para gerenciamento de estacionamentos . Revista Científica da UNIFENAS, 2023.
- **[10]** LAROCA, R.; SEVERO, E.; ZANLORENSI, L. A.; OLIVEIRA, L. S.; GONÇALVES, G. R.; SCHWARTZ, W. R.; MENOTTI, D. A Robust Real-Time Automatic License Plate Recognition Based on the YOLO Detector . In: International Joint Conference on Neural Networks (IJCNN), 2018. (UFPR/UFMG; avaliado em placas brasileiras.)

**Legislação brasileira**

- **[11]** BRASIL. Lei nº 13.709, de 14 de agosto de 2018 — Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília: Presidência da República, 2018.

**Normas técnicas e documentação (sem equivalente nacional)**

- **[12]** OASIS. MQTT Version 3.1.1 — OASIS Standard , 2014. (A versão 3.1.1 é a norma ISO/IEC 20922:2016.)
- **[13]** FETTE, I.; MELNIKOV, A. RFC 6455: The WebSocket Protocol . IETF, 2011.
- **[14]** ELECFREAKS. Ultrasonic Ranging Module HC-SR04 — Datasheet .
- **[15]** ESPRESSIF SYSTEMS. ESP32 Series Datasheet .
- **[16]** GERLOUGH, D. L.; HUBER, M. J. Traffic Flow Theory: A Monograph . TRB Special Report 165. Washington: Transportation Research Board, 1975.

### Fala auxiliar — norte para desenvolver a própria explicação

**Orientação de estudo; não é uma fala pronta para decorar ou ler.**

Agrupe as referências por finalidade: contexto do problema, trabalhos relacionados e fundamento das tecnologias. Explique que a literatura orienta as decisões, mas seus percentuais e resultados não são medidas do nosso protótipo. Agradeça à banca e à orientadora e faça a transição para perguntas, preservando a disponibilidade de todos os integrantes para explicar o projeto.

**Ideias que devem aparecer na explicação:**

- Quais fontes dimensionam o contexto.
- Quais trabalhos sustentam a comparação e a leitura de placas.
- Quais documentos fundamentam protocolos e componentes.

**Esclarecimento para perguntas da banca:** Vaga Fácil tem Coelho como primeiro autor e Carvalho como coautora. A referência MQTT 3.1.1 da OASIS é de 2014. O HC-SR04 é referência do componente originalmente previsto; não atribuir seus parâmetros às sondas adquiridas. Evitar alegar inexistência universal de publicações nacionais sobre um tema tecnológico.

---


---

# Parte IV — Preparação e consulta rápida

## 21. Ensaio da equipe

Cada integrante deve conseguir explicar o exemplo de dois tickets e uma vaga tomada, mesmo que esse slide seja responsabilidade de outra pessoa. Ensaiar perguntas cruzadas é mais útil que memorizar parágrafos.

Yanne deve dominar a relação entre problema, objetivo e método, além de explicar três vagas físicas versus 36 simuladas. Leandro deve conseguir abrir o diagnóstico e mostrar a origem de cada dado. Paulo deve distinguir a contribuição do artefato, os resultados computacionais e os resultados físicos efetivamente observados.

Antes da banca, conferir que as falas, os slides e a situação da bancada correspondem. Se a montagem tiver sido ensaiada, registrar o que funcionou e sob quais condições. Se um ponto ainda não tiver evidência, manter a descrição como procedimento previsto ou limitação, sem convertê-lo em resultado.

## 22. Consulta rápida: respostas em uma ideia

| Assunto | Ideia que deve permanecer correta |
| --- | --- |
| O que o sensor informa | Distância interpretada como presença, não identidade |
| O que a câmera informa | Placa observada no ponto configurado, não uma reserva |
| Quem decide | Backend NestJS |
| Onde roda a decisão | Notebook, em instância única |
| Onde fica o banco | SQLite no disco local do notebook |
| Quantas vagas físicas | Três, com um ESP32 e sensor por vaga |
| Quantas vagas simuladas | 36 em modo e banco separados |
| Câmera disponível | Uma, fixa na A-02 no roteiro recomendado |
| Como entra a placa | Cadastro manual ou leitor configurado para a entrada |
| Quando confirma | Após o filtro local e o intervalo do servidor |
| Quem entra na fila | Ticket que perdeu a reserva sem alternativa |
| O que ocorre sem sensor confiável | A vaga não é ofertada; vínculos são preservados |
| O que ocorre sem identidade | Um conflito pode não ser reconhecido |
| O que a saída significa | Liberação detectada da vaga, não passagem por portão externo |
| O que o teste comprova | Comportamento esperado no cenário computacional verificado |
| O que falta medir | Sensoriamento e OCR reais, desempenho físico e demais métricas não ensaiadas |

## 23. Glossário

| Termo | Significado no projeto |
| --- | --- |
| IoT | Dispositivos físicos conectados que fornecem dados ao sistema |
| Nó | ESP32 com o sensor e a configuração de uma vaga |
| Firmware | Programa gravado no microcontrolador |
| Broker | Intermediário que recebe e distribui mensagens MQTT |
| Tópico | Endereço lógico de publicação/assinatura, como `parking/A/A-02` |
| Payload | Conteúdo da mensagem, neste caso JSON |
| API | Interface de comunicação do servidor |
| Endpoint | Rota específica da API |
| OCR | Reconhecimento de caracteres em uma imagem |
| LPR/ALPR | Leitura ou reconhecimento de placa veicular |
| Heartbeat | Mensagem periódica para acompanhar comunicação e estado |
| Last Will | Mensagem configurada para sinalizar desconexão anormal detectada pelo broker |
| QoS | Nível de serviço de entrega da mensagem MQTT |
| FIFO | Atendimento na ordem de entrada na fila |
| Vacância | Condição de ausência na vaga e sua confirmação antes da reoferta |
| Persistência | Dados gravados para sobreviver ao encerramento do processo |
| Transação | Grupo de operações gravado segundo os mecanismos de consistência do banco |
| Telemetria | Dados operacionais enviados pelos dispositivos para acompanhamento |
| Asserção | Checagem automatizada de uma condição esperada |
| Instância única | Um processo de backend responsável pelo estado operacional |

## 24. Referências para aprofundamento e conferência

O conteúdo do guia foi confrontado com o código do backend, firmware e leitor, com os relatórios de verificação e com a apresentação atual. Arquivos de apoio do projeto: `documentacao/guias/PROTOTIPO_FINAL.md`, `documentacao/guias/INTEGRACAO_HARDWARE.md`, `apresentacao/APRESENTACAO.md`, `documentacao/relatorios/REVISAO_FINAL.txt`, `documentacao/relatorios/VALIDACAO_PORTATIL.txt` e o artigo Word.

Para conferência bibliográfica, a fonte primária de **Vaga Fácil** identifica Coelho como primeiro autor: [artigo da UNIFENAS](https://revistas.unifenas.br/index.php/revistaunifenas/en/article/download/877/333). A norma **MQTT 3.1.1** utilizada na referência foi publicada em 29 de outubro de 2014: [OASIS Standard](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html).

Este documento é um material interno de preparação. Para perguntas sobre resultados, a referência decisiva é o registro dos ensaios realmente executados pela equipe, com suas condições e limitações.
