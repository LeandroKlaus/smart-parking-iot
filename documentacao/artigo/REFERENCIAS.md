# Referências e base científica

Fontes citadas na apresentação (`apresentacao/apresentacao.html`, slide 12) e no roteiro de defesa
(`apresentacao/APRESENTACAO.md`), com o dado que cada uma sustenta, o link e as ressalvas ao citar.

**Composição:** das 16 referências, **11 são brasileiras** (itens 1 a 11). Os itens 12 a 16 são
normas e documentação técnica dos componentes usados — **não existe publicação nacional
equivalente** para a especificação do MQTT, para a RFC do WebSocket nem para os datasheets do
sensor e do microcontrolador: esses documentos *são* a fonte primária da tecnologia.

> **Como usar:** os números entre colchetes são os mesmos marcadores dos slides. Na monografia,
> adapte à norma exigida pela instituição (ABNT autor-data ou numérico) e inclua a data de acesso
> do dia em que você consultar cada link.

---

## 1. Fontes brasileiras — o problema e o mercado

### [1] CNDL; SPC Brasil; Sebrae — *Pesquisa Mobilidade Urbana 2022*

CONFEDERAÇÃO NACIONAL DE DIRIGENTES LOJISTAS (CNDL); SERVIÇO DE PROTEÇÃO AO CRÉDITO (SPC BRASIL);
SEBRAE. **Pesquisa Mobilidade Urbana 2022**. Brasília, 2022.
Divulgada em: *População dos grandes centros perde em média 21 dias do ano no trânsito, aponta
CNDL / SPC Brasil*. Portal CNDL, 15 jun. 2022.
https://site.cndl.org.br/populacao-dos-grandes-centros-perde-em-media-21-dias-do-ano-no-transito-aponta-cndl-spc-brasil/

> Amostra de **800 entrevistados em todas as capitais**. Quem mora em capital passa cerca de
> **2 horas por dia no trânsito** para ir ao trabalho, escola ou fazer compras — o equivalente a
> **21 dias por ano**. O tempo médio parado em congestionamento é de **64,5 minutos por dia**.

*Uso no TCC:* abre o slide 01 e substitui, com dado nacional, o que antes vinha de estudo
norte-americano. É pesquisa de opinião encomendada por entidades do varejo — apresente como
"pesquisa CNDL/SPC Brasil", não como artigo revisado por pares.

### [2] CNDL; SPC Brasil; Sebrae — *Impactos da Mobilidade Urbana no Varejo*

CNDL; SPC BRASIL; SEBRAE. **Impactos da Mobilidade Urbana no Varejo**. Brasília.
Divulgada em: *Pesquisa: estacionamentos rotativos impactam diretamente no resultado das vendas do
comércio*. SEGS, 31 maio 2022.
https://www.segs.com.br/veiculos/347840-pesquisa-estacionamentos-rotativos-impactam-diretamente-no-resultado-das-vendas-do-comercio

> **52%** dos brasileiros já deixaram de comprar em determinado estabelecimento por falta de
> estacionamento próprio. **72%** dizem que ter estacionamento por perto contribui para a decisão de
> ir a uma loja e **66%** apontam o estacionamento próprio do estabelecimento. **56%** se sentem mais
> seguros comprando em shopping do que em loja de rua.

*Uso no TCC:* é o dado que liga o problema ao **varejo** — garantir a vaga não é conforto, é
conversão de visita em venda. Aparece nos slides 01, 02 e 10.

### [3] Abrasce — *Censo Brasileiro de Shopping Centers* / *Números do Setor*

ASSOCIAÇÃO BRASILEIRA DE SHOPPING CENTERS (ABRASCE). **Censo Brasileiro de Shopping Centers** /
**Números do Setor**. São Paulo, 2025.
https://abrasce.com.br/numeros/numeros-do-setor/

> **658 shoppings** em operação em 253 cidades; **1.071.465 vagas de estacionamento**;
> **471 milhões de visitas por mês**; **tempo médio de permanência de 80 minutos** (recorde);
> 124,7 mil lojas e 18,3 milhões de m² de ABL.

*Uso no TCC:* dimensiona o mercado exato do projeto (shopping) e — importante — o **tempo médio de
permanência de 80 minutos** é o que fundamenta a distribuição de permanência usada na simulação
(slide 06). Os números do setor são atualizados anualmente: **confirme antes da defesa**.

### [4] Ipea — *Tendências e desigualdades da mobilidade urbana no Brasil I*

PEREIRA, R. H. M.; WARWAR, L.; PARGA, J.; BAZZO, J.; BRAGA, C. K. V.; HERSZENHUT, D.; SARAIVA, M.
**Tendências e desigualdades da mobilidade urbana no Brasil I: o uso do transporte coletivo e
individual**. Texto para Discussão n. 2673. Brasília: Instituto de Pesquisa Econômica Aplicada
(Ipea), 2021.
https://repositorio.ipea.gov.br/items/0597865a-d364-4451-9952-d910509fdc10

> Documenta a substituição persistente do transporte coletivo pelo individual motorizado nas cidades
> brasileiras desde os anos 2000, com piora das condições de deslocamento e aumento desigual dos
> tempos de viagem.

*Uso no TCC:* é a fonte **acadêmica e oficial** (instituto federal de pesquisa) que explica *por que*
a frota cresce mais que a população — dá lastro ao argumento do slide 01 e é a referência mais forte
do grupo, do ponto de vista de rigor.

### [5] Detran-AM / IMMU, via Portal Em Tempo — frota de Manaus

RODRIGUES, P. **Frota de 1,3 milhão de veículos pressiona trânsito e desafia mobilidade em Manaus**.
Portal Em Tempo, Manaus, 2026. (Dados do Departamento Estadual de Trânsito do Amazonas — Detran-AM —
e do Instituto Municipal de Mobilidade Urbana — IMMU.)
https://emtempo.com.br/454278/amazonas/frota-milhao-veiculos-pressiona-transito-mobilidade-manaus/

> **Manaus** fechou 2025 com **1.042.973 veículos**, cerca de **79%** da frota do Amazonas
> (1.317.699 veículos), para uma população estimada em 2,303 milhões — aproximadamente
> **2,2 habitantes por veículo**. A frota cresceu **119% na última década**, enquanto a população
> cresceu 27%.

> ⚠️ **Atenção — divergência entre veículos de imprensa.** Algumas matérias atribuem o número
> 1.317.699 a *Manaus* e outras ao *estado do Amazonas*. A leitura internamente coerente é:
> **AM = 1.317.699** e **Manaus = 1.042.973** (≈ 79% do estado). **Solicite o dado oficial ao
> Detran-AM** (ou consulte as estatísticas publicadas pelo órgão) e cite o órgão como fonte
> primária, usando a matéria apenas como veículo de divulgação. Se a banca perguntar de onde vem o
> número, essa é a resposta correta.

### [6] Senatran — *Estatísticas — Frota de Veículos*

BRASIL. Ministério dos Transportes. Secretaria Nacional de Trânsito (SENATRAN). **Estatísticas —
Frota de Veículos**. Brasília, 2025.
https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-Senatran/estatisticas-frota-de-veiculos-senatran

> Frota nacional de **123.974.520 veículos** ao fim de 2024 (+3,98% sobre 2023), dos quais
> **63.300.406 automóveis** (51,06%) e 28.295.262 motocicletas (22,82%).

*Uso no TCC:* ordem de grandeza nacional (slide 10). É **dado oficial**, publicado mensalmente —
**use o mais recente no dia da defesa**.

---

## 2. Estado da arte — pesquisa brasileira em estacionamento inteligente

Este grupo é o que sustenta a **originalidade** do trabalho: mostra o que já foi publicado no Brasil
e o que ainda não foi feito.

### [7] Castro, Teixeira, Nakamura e Meneguette (2017) — CoUrb/SBC

CASTRO, M. R. O.; TEIXEIRA, M. A.; NAKAMURA, L. H. V.; MENEGUETTE, R. I. **Gerenciamento automático
de vagas em estacionamentos baseado em redes de sensores sem fio para ITS**. In: I Workshop de
Computação Urbana (CoUrb), Simpósio Brasileiro de Redes de Computadores (SBRC). Porto Alegre:
Sociedade Brasileira de Computação, 2017.
https://sol.sbc.org.br/index.php/courb/article/view/2568

> Serviço de gerenciamento de vagas baseado em **rede de sensores sem fio** de baixo custo, com nós
> monitorando o pátio e enviando dados periodicamente a um sistema de transporte inteligente (ITS).

*Uso no TCC:* referência nacional direta, publicada pela SBC. Mostra que sensoriamento de vaga por
IoT é linha de pesquisa estabelecida no Brasil — e que o foco dela é **detectar e informar**.

### [8] Nascimento Junior, Souza Junior, Cezário e Borges (2020) — REIC/SBC

NASCIMENTO JUNIOR, G. L.; SOUZA JUNIOR, V.; CEZÁRIO, A. L. O.; BORGES, J. E. V. **Sistema de
Gerenciamento de um Estacionamento Inteligente utilizando sensores de efeito Hall**. Revista
Eletrônica de Iniciação Científica em Computação (REIC/SBC), v. 18, n. 2, 2020.
https://seer.ufrgs.br/reic/article/view/99915

> Sistema em plataforma Arduino integrado a **sensores de efeito Hall** para identificar veículos em
> cada vaga e agilizar a busca por estacionamento.

*Uso no TCC:* comparação direta de tecnologia de sensor (efeito Hall × ultrassônico) e mais um caso
nacional de sistema que **informa** a disponibilidade.

### [9] Coelho *et al.* (2023) — Revista Científica da UNIFENAS

COELHO, E. J.; CARVALHO, I. S.; FERREIRA, T. R. M.; RAMOS, C. A. **Vaga Fácil: sistema embarcado para gerenciamento de estacionamentos**.
Revista Científica da UNIFENAS, 2023.
https://revistas.unifenas.br/index.php/revistaunifenas/article/view/877

> Aplicativo em Flutter que exibe em tempo real as vagas disponíveis, a partir de sensores ligados a
> **NodeMCU ESP8266** por vaga, com dados no Firebase Realtime Database.

*Uso no TCC:* é o trabalho nacional mais próximo do nosso (sensor por vaga + app + tempo real) — e
por isso o melhor contraste: ele **mostra** as vagas livres; o nosso **atribui** uma vaga e mantém a atribuição por realocação ou fila, conforme disponibilidade.

### [10] Laroca *et al.* (2018) — reconhecimento de placas brasileiras

LAROCA, R.; SEVERO, E.; ZANLORENSI, L. A.; OLIVEIRA, L. S.; GONÇALVES, G. R.; SCHWARTZ, W. R.;
MENOTTI, D. **A Robust Real-Time Automatic License Plate Recognition Based on the YOLO Detector**.
In: International Joint Conference on Neural Networks (IJCNN), 2018.
https://arxiv.org/abs/1802.09567

> Pesquisa de autores da **UFPR e UFMG** avaliada em **placas brasileiras** (base SSIG, 2.000 quadros
> de 101 vídeos): **93,53%** de acerto a 47 FPS, superando OpenALPR (93,03%) e Sighthound (89,80%).
> A literatura registra queda relevante de acurácia sob chuva, baixa luminosidade e ângulo ruim.

*Uso no TCC:* sustenta a viabilidade do LPR **e justifica a arquitetura**: como a leitura de placa
degrada em condições adversas, a *presença* nunca depende da câmera — ela vem do ultrassônico. O
sensor responde "**há** um veículo?"; a câmera, "**qual** veículo?". Publicado em conferência
internacional, mas é **pesquisa brasileira sobre placas brasileiras**.

---

## 3. Legislação brasileira

### [11] LGPD

BRASIL. **Lei nº 13.709, de 14 de agosto de 2018** — Lei Geral de Proteção de Dados Pessoais (LGPD).
Brasília: Presidência da República, 2018.
https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm

> Art. 5º, I: dado pessoal é "informação relacionada a pessoa natural identificada ou
> **identificável**". A placa, por permitir identificar o titular mediante associação a outras
> bases, é tratada como dado pessoal.

*Uso no TCC:* fundamenta a seção de privacidade — base legal, minimização, retenção limitada e
anonimização da placa nos relatórios de BI.

---

## 4. Normas técnicas e documentação (sem equivalente nacional)

Estes cinco documentos **são** a fonte primária da tecnologia empregada. Não há norma ou publicação
brasileira que os substitua — citar um artigo nacional no lugar da especificação seria citação
indireta e mais fraca.

### [12] OASIS — MQTT

OASIS. **MQTT Version 3.1.1 — OASIS Standard**, 2014. A versão 3.1.1 é normalizada como
**ISO/IEC 20922:2016**.
https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html

> Protocolo de mensageria *publish/subscribe* leve, aberto e simples, projetado para comunicação
> máquina-a-máquina (M2M) e ambientes restritos.

*Uso no TCC:* responde "por que MQTT e não HTTP?" com um padrão formal (inclusive com norma ISO),
não com preferência pessoal.

### [13] IETF — WebSocket

FETTE, I.; MELNIKOV, A. **RFC 6455: The WebSocket Protocol**. IETF, 2011.
https://www.rfc-editor.org/rfc/rfc6455

> Canal bidirecional e persistente sobre uma única conexão TCP entre cliente e servidor.

*Uso no TCC:* fundamenta a camada de tempo real — o servidor **empurra** o estado; o app não faz
*polling* — e deixa claro que MQTT e WebSocket resolvem problemas diferentes.

### [14] Elecfreaks — HC-SR04

ELECFREAKS. **Ultrasonic Ranging Module HC-SR04 — Datasheet**.
https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf

> Faixa de **2 cm a 400 cm**, precisão de até **3 mm**, ângulo efetivo **< 15°**, pulso ultrassônico
> de **40 kHz**, alimentação 5 V, disparo por pulso de 10 µs.

*Uso no TCC:* especificação do HC-SR04 originalmente previsto; não atribuir seus parâmetros ao sensor adquirido.

**Referência complementar — sensor adquirido AJ-SR04M:** [manual AJ-SR04M](https://mantech.co.za/Datasheets/Products/AJ-SR04M-200925A.pdf). O modelo foi identificado pela inscrição do módulo; revisão e configuração precisam ser conferidas. O manual descreve modos por R19 e zona cega de 20 cm. O projeto utiliza TRIG/ECHO, três ESP32 independentes e adequação de ECHO quando alimentado em 5 V. Parâmetros documentais não constituem resultados medidos nas unidades. Referência incluída no artigo: AJ-SR04M: Arduino distance measuring transducer sensor: user manual. [S. l.: s. n.], [s. d.]. Acesso em: 12 dez. 2026.

### [15] Espressif — ESP32

ESPRESSIF SYSTEMS. **ESP32 Series Datasheet**.
https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf

> Microcontrolador Xtensa dual-core de 32 bits com Wi-Fi 802.11 b/g/n e Bluetooth integrados,
> para aplicações de IoT de baixo custo e baixo consumo.

*Uso no TCC:* justifica a escolha do microcontrolador — o rádio integrado dispensa módulo externo,
o que reduz custo por vaga.

### [16] Gerlough e Huber — teoria do fluxo de tráfego

GERLOUGH, D. L.; HUBER, M. J. **Traffic Flow Theory: A Monograph**. TRB Special Report 165.
Washington: Transportation Research Board, 1975.
https://onlinepubs.trb.org/onlinepubs/sr/sr165/165.pdf
Ver também: GERLOUGH, D. L.; SCHUHL, A. **Use of Poisson Distribution in Highway Traffic**. Eno
Foundation for Highway Traffic Control, 1955.

> Se os intervalos entre veículos (*headways*) seguem distribuição exponencial negativa, a contagem
> de chegadas por unidade de tempo segue distribuição de **Poisson**.

*Uso no TCC:* fundamenta o gerador de tráfego do backend (`SimulationService`), que usa intervalos
exponenciais — a simulação não usa um intervalo arbitrário, e sim o modelo consagrado de chegadas
veiculares aleatórias. **Substituição nacional possível:** o *Manual de Estudos de Tráfego* do
DNIT/IPR (Rio de Janeiro, 2006) é a referência brasileira de metodologia de estudos de tráfego; se
quiser citá-lo, **verifique antes** no documento a passagem sobre distribuições de chegada, porque
não a confirmei.

---

## Boas práticas ao usar estes dados na defesa

1. **Nenhum número na tela sem fonte.** Todos os dados dos slides têm marcador `[n]` e constam do
   slide 12, com o nome da fonte e o título do estudo/matéria.
2. **Separe o medido do simulado.** Ocupação, permanência média, realocações e falsos positivos
   mostrados no painel são gerados e gravados **pelo próprio sistema**; as referências 1 a 6
   dimensionam o problema e o mercado, não medem o protótipo.
3. **Classifique o tipo de fonte.** Ipea [4], Senatran [6] e os artigos da SBC [7][8] e da UNIFENAS
   [9] têm peso acadêmico/oficial. CNDL/SPC [1][2] e Abrasce [3] são pesquisas setoriais —
   perfeitamente citáveis, desde que apresentadas como tal. A matéria do Em Tempo [5] é veículo de
   divulgação: a fonte primária é o Detran-AM.
4. **Confira os dados voláteis** na semana da defesa: frota nacional [6], frota de Manaus [5] e
   números do setor de shoppings [3] mudam todo ano.
5. **Declare as limitações.** O protótipo tem 3 vagas físicas e 36 simuladas; não houve coleta em
   estacionamento real nem avaliação com usuários; os tempos estão em escala comprimida. É trabalho
   futuro — reconhecer fortalece a defesa.

---

## Apêndice — referencial internacional (opcional)

Foram **retiradas dos slides** por sua escolha de priorizar fontes brasileiras. Ficam registradas
aqui caso a banca peça literatura internacional ou você queira usá-las no capítulo de referencial
teórico da monografia. São as referências canônicas do tema:

- SHOUP, D. C. **Cruising for parking**. *Transport Policy*, v. 13, n. 6, p. 479–486, 2006.
  Revisão de 16 estudos (1927–2001): 3,5 a 14 minutos para achar vaga e de 8% a 74% do tráfego
  procurando vaga em áreas congestionadas (média ≈ 30%). **Ressalva:** os estudos mediram o
  *cruising* onde ele era esperado — não vale como "30% de todo o trânsito".
- SHOUP, D. C. **Cruising for Parking**. *ACCESS Magazine*, 2007. Westwood Village (Los Angeles):
  950 mil milhas, 47 mil galões de gasolina e 730 t de CO₂ por ano em 15 quadras.
- INRIX. **Searching for Parking Costs Americans $73 Billion a Year** (INRIX Parking Study), 2017.
  17 h/ano e US$ 345/ano por motorista nos EUA; ~18 mil entrevistados em três países.
- SFMTA. **SFpark: Pilot Project Evaluation**. São Francisco, 2014. Com sensores e preço dinâmico,
  o tempo de busca caiu 43% (13% nas áreas de controle) e os km rodados e emissões da circulação
  caíram 30%. É a evidência de campo mais forte de que gerir ocupação em tempo real funciona.
- LIN, T.; RIVANO, H.; LE MOUËL, F. **A Survey of Smart Parking Solutions**. *IEEE Transactions on
  Intelligent Transportation Systems*, v. 18, n. 12, p. 3229–3253, 2017. Taxonomia que classifica o
  projeto como *reservation-based*.
