# Smart Parking — apresentação de TCC para a banca

**Equipe:** Yanne Portela Osório · Leandro Klaus Santos Lima · Paulo Ygor Andrade Oliveira.

**Orientadora:** Márcia Priscila Pimentel da Silva.

Roteiro de 12–15 minutos, incluindo o fluxo físico. As falas descrevem a implementação e distinguem verificação de software de resultados físicos; atualizar o relato dos ensaios somente depois de executá-los.

## Divisão dos slides

| Apresentador | Slides | Responsabilidade |
| --- | --- | --- |
| Yanne | Capa e 01–03 | Problema, objetivos e método |
| Leandro | 04–08 e ensaio | Hardware, integração, banco e regras |
| Paulo | 09–12 | Verificações, limitações, contribuição e referências |

## Preparação

- Montar a bancada conforme [PROTOTIPO_FINAL.md](../documentacao/guias/PROTOTIPO_FINAL.md) e imprimir [PLACAS-PROTOTIPO.html](PLACAS-PROTOTIPO.html).
- Iniciar `atalhos/INICIAR-PROTOTIPO.cmd`, abrir `/hardware`, `/cancela` e os apps dos tickets. O modo físico não possui botões de simulação ou reset.
- Iniciar a câmera com `scripts/INICIAR-CAMERA.ps1 -Local A-02`. Confirmar as leituras corretas antes da apresentação.
- Abrir `apresentacao/apresentacao.html`. Setas navegam, F11 amplia, T exibe a fala de treino. Manter as falas ocultas durante a banca.
- A confirmação física padrão é 10 s e a vacância é 120 s; não apresentar o tempo acelerado do modo de simulação como tempo físico.
- Se for necessário usar o modo de simulação, iniciar `atalhos/APRESENTAR-NO-NOTEBOOK.cmd` e identificar essa parte como simulação. Os bancos são separados.

## Falas por slide

### CAPA — Smart Parking — Yanne

> Boa noite, membros da banca. Somos Yanne Portela Osório, Leandro Klaus Santos Lima e Paulo Ygor Andrade Oliveira. Apresentamos o Smart Parking, um sistema de alocação dinâmica de vagas com Internet das Coisas e realocação em tempo real. O trabalho conecta a presença detectada na vaga, a identificação do veículo e a orientação ao motorista. Eu apresento o problema, os objetivos e o método; Leandro explica a implementação e o protótipo; Paulo apresenta a verificação, as limitações e a conclusão.

### 01 — Problema e contexto — Yanne

> Informar que há uma vaga livre não garante que ela continuará disponível quando o motorista chegar. Outro veículo pode ocupá-la durante o deslocamento, e uma indicação estática deixa de orientar corretamente. Nosso problema é manter a relação entre o motorista e a vaga atribuída mesmo quando a ocupação muda. Os estudos citados contextualizam a dificuldade de estacionar. Eles não são resultados medidos pela nossa equipe.

### 02 — Objetivos do trabalho — Yanne

> O objetivo geral é integrar sensoriamento, identificação e alocação para manter a indicação de uma vaga ao motorista. Os objetivos específicos são detectar presença por ESP32, receber placas por reconhecimento de imagem, confirmar a ocupação antes de decidir, tratar conflitos por realocação ou fila e manter o acompanhamento nas interfaces. O critério de escolha da vaga é uma ordem configurada do pátio. Não calculamos uma rota por GPS nem a distância percorrida pelo veículo.

### 03 — Método e recorte do protótipo — Yanne

> O trabalho é uma pesquisa aplicada, orientada pela Design Science Research. Partimos dos requisitos, implementamos o artefato e verificamos os contratos e cenários do software. O protótipo físico utiliza três vagas instrumentadas. O cenário lógico com 36 vagas permanece em um modo separado de simulação, usado para exercitar lotação e fila. Assim, distinguimos a verificação computacional dos ensaios de sensores e de reconhecimento de imagem. Leandro vai explicar como as partes se comunicam.

### 04 — Bancada física e identificação — Leandro

> Cada vaga possui um ESP32 WROOM de 30 pinos e uma sonda ultrassônica. TRIG usa GPIO 5 e ECHO usa GPIO 18, com adequação de nível quando o retorno é de 5 volts. O firmware filtra cinco leituras concordantes e transmite também distância e diagnóstico. Para a bancada com uma webcam, a configuração de referência é a câmera fixa na A-02, com cartões de placas fictícias voltados para ela. A entrada pode ser cadastrada pelo operador. Isso permite verificar presença nas três vagas e identificação na A-02; não significa cobertura visual automática de todo o pátio.

### 05 — Arquitetura e banco de dados — Leandro

> O ESP32 transmite por MQTT ao broker Aedes do servidor. A webcam é processada no notebook por Python, OpenCV e EasyOCR e envia a placa por HTTP. NestJS concentra as regras; Next.js apresenta entrada, painel, aplicativo e diagnóstico; Socket.IO distribui as atualizações. O banco adotado é SQLite, no disco local do notebook. Agora ele mantém tickets, vagas, fila, histórico, telemetria e um estado de recuperação gravado em transação. Não é necessário instalar PostgreSQL ou um banco nas placas. O backup é criado pela API do SQLite.

### 06 — Contrato e segurança da leitura — Leandro

> A mensagem MQTT identifica o dispositivo, a vaga, o estado, a validade e a distância. O servidor confere esses campos e o tópico. Presença inicia a confirmação de dez segundos; ausência após ocupação inicia a vacância de cento e vinte segundos. Falta de eco gera erro, não uma vaga livre. Se o dispositivo ficar sem comunicação, a vaga deixa de ser oferecida e as contagens são suspensas. Depois de um reinício, o vínculo do ticket é recuperado, mas a condição física precisa ser reconfirmada por uma mensagem ao vivo. O diagnóstico mostra o que foi realmente recebido.

### 07 — Realocação e fila — Leandro

> Considere ABC1D23 com reserva na A-01 e DEF2G34 na A-02. Se ABC1D23 ocupar a A-02 e a câmera informar essa identidade, o servidor associa o ocupante à vaga usada e procura outra vaga para DEF2G34. A reserva anterior do primeiro veículo pode se tornar a alternativa do segundo. Se não houver vaga disponível com sensor válido, o ticket prejudicado entra em fila FIFO. A próxima liberação atende essa fila. Uma placa identificada sem ticket também permite reconhecer o conflito; sem identidade, a presença pode ser atribuída ao titular da reserva, o que continua sendo uma limitação.

### 08 — Ensaio do fluxo integrado — Leandro

> Na execução física, começamos no diagnóstico e conferimos os três sensores. Cadastramos os dois cartões na entrada e abrimos seus tickets. Uma presença breve deve ser descartada. Em seguida, o cartão ABC1D23 é levado à A-02, junto do alvo detectável pelo ultrassom. A leitura da placa e a confirmação de presença devem provocar a realocação do segundo ticket. Depois, mostramos saída, contagem de vacância e histórico. Esta é a sequência preparada para o ensaio; os resultados de bancada apresentados precisam corresponder ao que foi efetivamente executado. Se usarmos a simulação como contingência, ela será identificada como simulação.

### 09 — Verificações e resultados de software — Paulo

> A verificação computacional cobre alocação, repetição de leitura, falso positivo, ordem de chegada de placa e presença, realocação, saída, lotação e fila. A suíte original executa nove cenários com cento e quarenta e uma asserções. A verificação específica do modo físico usa clientes MQTT e HTTP e acompanha Socket.IO, além de verificar falhas, backup e recuperação após reinício. Esses resultados confirmam o comportamento do software na configuração testada. Eles não são uma medição da precisão dos sensores nem da taxa de acerto da câmera.

### 10 — Limitações e cuidados — Paulo

> O protótipo tem três vagas e uma webcam. A câmera fixa identifica somente o ponto configurado; os outros pontos dependem de cadastro e associação à reserva. O uso de regiões da mesma imagem exige enquadramento e legibilidade suficientes. A revisão do sensor precisa ser confirmada para definir distâncias e níveis elétricos. As consultas e os canais gerais não possuem autorização completa por usuário, por isso a bancada usa rede privada e placas fictícias. Não afirmamos redução de tempo de busca ou desempenho comercial sem ensaios que comprovem esses efeitos.

### 11 — Conclusão e contribuição — Paulo

> A contribuição é reunir presença, identidade e vínculo com ticket para manter a orientação ao motorista quando a ocupação muda. A implementação dispõe de três nós físicos configuráveis, contratos de integração, realocação e fila, interfaces em tempo real e persistência local com recuperação e backup. A evolução da verificação computacional para o ensaio físico utiliza o mesmo núcleo de regras, mas exige validar a montagem e a leitura dos cartões. O trabalho oferece um artefato e um procedimento verificável, com suas capacidades e limitações explicitadas.

### 12 — Referências e encerramento — Paulo

> As referências incluem pesquisas sobre estacionamentos, reconhecimento de placas e documentação dos protocolos e dispositivos. Elas fundamentam o projeto e estão detalhadas no artigo. Encerramos destacando a integração entre sensoriamento, identificação, persistência e atualização da orientação ao motorista. Agradecemos à banca e à nossa orientadora, Márcia Priscila Pimentel da Silva. Estamos à disposição para perguntas e para detalhar a implementação e os ensaios realizados.

## Sequência do ensaio físico

1. Mostrar três sensores disponíveis em `/hardware`.
2. Cadastrar ABC1D23 e DEF2G34 em `/cancela` e abrir seus apps.
3. Fazer uma presença breve na A-01 e mostrar a reserva preservada.
4. Levar ABC1D23 à A-02, com leitura pela webcam, e aguardar a confirmação.
5. Mostrar DEF2G34 realocado para A-01 sem recarregar o app.
6. Retirar o primeiro alvo, mostrar saída e vacância de 120 s, além do histórico.
7. Mostrar o backup e relatar o ensaio prévio de reinício com recuperação de tickets.

## Respostas técnicas para a banca

- **Banco:** SQLite local, com tabelas de tickets, vagas, fila, eventos, leituras e estado de recuperação; WAL e backup consistente.
- **Onde fica:** no inicializador, `%LOCALAPPDATA%\SmartParkingPrototipo\smartparking-hardware.db`. Atualizar o pacote não troca esse arquivo.
- **O que ocorre se cair a rede:** a vaga sem mensagem recente fica indisponível para novas reservas; contagens são suspensas e vínculos preservados.
- **E se reiniciar:** recupera o estado salvo e aguarda mensagens ao vivo antes de confiar na condição física.
- **Uma webcam basta:** para o roteiro com ponto fixo A-02 e entrada manual. Cobertura dos quatro pontos só existe se regiões legíveis da imagem forem configuradas e ensaiadas.
- **Carrinho pequeno:** pode exigir alvo maior para refletir ultrassom, respeitando a zona cega do sensor.
- **“Mais próxima”:** prioridade ordinal configurada, sem GPS ou cálculo de rota.
- **Privacidade:** usar placas fictícias e rede privada; autenticação geral de usuários e canais não está implementada.
- **Resultados:** separar as verificações computacionais dos resultados físicos realmente obtidos. Não apresentar ensaios ainda não realizados como concluídos.
