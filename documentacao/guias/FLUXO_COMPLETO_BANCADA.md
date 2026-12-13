# Smart Parking — colocar a bancada para funcionar e gravar o vídeo

**Ticket, QR Code e alerta no celular:** siga [GUIA_TICKET_QR_E_REALOCACAO.md](GUIA_TICKET_QR_E_REALOCACAO.md), tambem disponivel no sistema em **Passo a passo** (`http://localhost:3001/roteiro`).

Atualizado em 9 de dezembro de 2026. Use este guia na rede da sua casa. A montagem informada é: três ESP32, três sensores e uma webcam USB Brio 100. A câmera interna do notebook também existe; escolha a imagem da Brio antes de iniciar o leitor.

## 1. O erro de inicialização foi corrigido

Faltava a pasta `pacote` em `D:\sp-allinone`. O ZIP e seu `.sha256` foram restaurados da instalação local e a cópia foi conferida por SHA-256. O inicializador precisa dos dois arquivos para verificar e extrair os programas. Não descompacte o ZIP manualmente nem retire seu `.sha256`.

Você pode abrir `D:\sp-allinone\INICIAR.cmd` ou usar a cópia instalada em `%LOCALAPPDATA%\SmartParkingPrototipo\projeto\INICIAR.cmd`. O banco é o mesmo neste usuário do Windows. Prefira a cópia local para não depender do pendrive durante o vídeo. Não inicie duas câmeras OCR ao mesmo tempo.

O servidor não controla um motor de cancela: a tela `/cancela` representa a entrada e emite o ticket. O sensor detecta presença; a webcam identifica a placa; o servidor cruza as duas informações.

## 2. O que já foi verificado neste notebook

- Pacote do pendrive restaurado e íntegro.
- Servidor respondendo no modo `hardware`, com SQLite, confirmação de presença de 10 s e vacância de 120 s.
- Webcam Brio 100 e câmera interna reconhecidas pelo Windows; captura real funcionou nos índices 0 e 1. A identidade de cada índice deve ser escolhida pela imagem, pois pode mudar.
- IP do notebook observado: **192.168.0.4**. Confira novamente se reconectar à rede.
- O Wi-Fi doméstico foi marcado como **Privado**, conforme sua autorização. A regra `SmartParking-Bancada-TCP` está habilitada para TCP 1883/3000/3001, somente perfil Privado e sub-rede local. Outros adaptadores não foram alterados.
- Os três sketches individuais já foram gerados no perfil do usuário, reutilizando as configurações Wi-Fi locais e as credenciais do servidor, sem copiá-las ao pendrive. O firmware com mensagens do sensor compilou com o core Espressif 4.0.0. Nenhuma placa foi gravada por esta correção.
- Na inspeção, nenhum ESP32 apareceu como porta USB. COM3 e COM4 eram Bluetooth. Isso não impede uma placa já gravada de funcionar por Wi-Fi, mas impede gravá-la pelo cabo até aparecer a porta correta.
- Na inspeção, os três sensores estavam indisponíveis e o OCR não estava ativo. A-01 tinha histórico de contato, mas estava offline. Nenhum ticket existia; A-01 estava em vacância e A-02/A-03 em `free`.

Esta lista registra o momento da inspeção. Use a opção **D** do menu e a página `/hardware` para saber a situação atual. Um circuito montado ainda precisa produzir leituras válidas. A captura da webcam não comprova que ela leu a placa corretamente.

## 3. Preparar o notebook e a rede

1. Conecte o carregador e mantenha o notebook acordado, com a tampa aberta.
2. Conecte o notebook à rede doméstica escolhida. Os ESP32 precisam usar a mesma rede, com Wi-Fi de 2,4 GHz disponível e sem isolamento entre dispositivos.
3. Nesse Wi-Fi doméstico confiável, use o perfil **Privado**. A regra autorizada do projeto permite TCP 1883, 3000 e 3001 apenas em redes Privadas e para a sub-rede local. Não desative o firewall.
4. Para conferir manualmente: Configurações do Windows → Rede e Internet → Wi-Fi → propriedades da rede conectada → tipo de perfil de rede → Privada.
5. Abra `INICIAR.cmd`, escolha **1** e aguarde **PRONTO**. Se já estiver ativo no modo físico, o inicializador reutiliza os serviços.
6. No navegador abra:

| Tela | Endereço no notebook | Uso |
| --- | --- | --- |
| Painel | http://localhost:3001 | Estado geral das vagas |
| Diagnóstico | http://localhost:3001/hardware | Leituras e disponibilidade reais |
| Entrada | http://localhost:3001/cancela | Informar placa e retirar ticket |
| Motorista | http://localhost:3001/app | Acompanhar um ticket |

Não é necessário abrir MySQL, Mosquitto ou executar `npm install`. O servidor inicia o broker MQTT e o SQLite. A câmera é iniciada separadamente.

Se aparecer erro, não siga cadastrando tickets: abra a opção **D — Diagnosticar bancada** e consulte a seção de problemas abaixo.

## 4. Configurar e gravar os três ESP32

Esta parte é feita uma vez e repetida se mudar Wi-Fi, senha, IP do notebook ou código. As três placas devem ter identificadores diferentes. Não grave A-01 em todas: elas disputariam a mesma identidade MQTT.

### 4.1. Encontrar a porta USB verdadeira

1. Identifique fisicamente as placas com etiquetas A-01, A-02 e A-03.
2. Para a primeira gravação, conecte somente A-01 por USB usando cabo **de dados**. Um cabo só de carga pode acender o LED e não criar porta COM.
3. Pressione Windows+X → Gerenciador de Dispositivos → Portas (COM e LPT).
4. Observe a porta que surge ao conectar e desaparece ao desconectar. Pode ter nome USB Serial, CP210x, CH340 ou semelhante. Anote a COM real.
5. Não escolha uma porta descrita como Bluetooth. Se nenhuma surgir, teste outro cabo de dados e outra porta USB. Se aparecer dispositivo desconhecido, identifique o conversor USB da placa antes de instalar seu driver oficial.

### 4.2. Gerar as configurações individuais

1. Os três arquivos já foram preparados nesta correção. Se o Wi-Fi, senha e endereço continuarem os mesmos, vá à etapa 4.3. Para configurar novamente, com o servidor iniciado, escolha **6 — Configurar as três placas** no menu.
2. Digite o nome exato do Wi-Fi doméstico, depois a senha; ela não aparece na tela.
3. Informe o IPv4 do notebook: **192.168.0.4**, se a opção D continuar mostrando esse endereço. Não coloque `http://`, `:1883` ou o IP do ESP32.
4. Os sketches são preparados nestas pastas:

```text
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-01\smart_parking
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-02\smart_parking
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-03\smart_parking
```

Cada pasta contém `smart_parking.ino` e `config.h`. O `config.h` contém Wi-Fi, endereço MQTT, credenciais do servidor e identificação daquela vaga. Ele é diferente do `config.json` do servidor. Guarde as senhas fora da gravação do vídeo.

O comando `mqtt.setServer(SP_MQTT_HOST, SP_MQTT_PORT);` já está correto no firmware. Os valores ficam em `config.h`. Não edite `Arduino.h` da biblioteca PubSubClient: aquele arquivo é parte dos testes da biblioteca.

### 4.3. Gravar pelo Arduino IDE

1. Abra o Arduino IDE pela opção **5** do menu.
2. Use Arquivo → Abrir e abra o `.ino` da pasta **A-01 gerada acima**. Não grave o sketch de exemplo sem configuração.
3. Em Ferramentas → Placa, selecione **ESP32 Dev Module**, do pacote **esp32 by Espressif Systems**, para o WROOM usado neste projeto. Não selecione Arduino Nano ESP32.
4. Selecione a porta USB identificada na etapa anterior.
5. Clique na seta de upload e aguarde a conclusão. Se ficar em `Connecting...`, segure BOOT ao iniciar a conexão e solte quando começar a gravar. Se falhar, confira a mensagem, a porta e o cabo.
6. Abra o Monitor Serial e selecione **115200 baud**. Pressione EN para reiniciar.
7. Confira que o início informa **Vaga: A-01** e mostra distância, Wi-Fi e conexão MQTT. Ver apenas “Servidor configurado” não comprova conexão MQTT: procure **Conectado ao servidor**.
8. Desconecte A-01 do notebook, repita para A-02 usando seu próprio `.ino`, e depois A-03.
9. Alimente as três placas para o ensaio. Depois de gravadas, comunicam-se por Wi-Fi; não precisam permanecer em portas USB de dados do notebook.

O computador já tem o core Espressif e PubSubClient. O script de preparação agora preserva o core já instalado. Não é necessário reinstalar tudo para cada gravação.

### Alternativa por PowerShell

Na pasta do projeto, clique na barra de endereço do Explorador, digite `powershell` e pressione Enter. Substitua **COM5** pela porta que você identificou. Feche o Monitor Serial antes de gravar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\GRAVAR-ESP32.ps1 -Vaga A-01 -Porta COM5 -Gravar
```

Repita trocando `-Vaga` e a porta conforme a placa conectada. Sem `-Gravar`, o script somente compila. Não copie os prefixos `PS D:\...>` junto com os comandos.

## 5. Fazer cada sensor entregar uma leitura válida

Faça primeiro em A-01, depois A-02 e A-03. O Monitor Serial funciona para diagnosticar o sensor mesmo antes da conexão MQTT.

1. Desligue a alimentação antes de corrigir os fios.
2. Confira pelo nome impresso: TRIG do sensor no **GPIO 5**, ECHO no **GPIO 18**, alimentação conforme a revisão do sensor e **GND comum**. GPIO 5 não significa o quinto pino físico.
3. Se o ECHO do módulo for 5 V, ele deve passar pela adaptação de nível prevista no manual antes de chegar ao GPIO18. Não ligue ECHO de 5 V diretamente ao ESP32. Confira o circuito na seção 10 do [manual de montagem](MANUAL_MONTAGEM_E_TESTE.md).
4. Confirme o modelo/revisão e o modo de pulso TRIG/ECHO do AJ-SR04M. Não mude resistores de seleção por tentativa; uma revisão configurada para serial não responde ao programa de pulso.
5. Fixe a sonda e coloque um alvo plano e largo, de frente para ela. Para iniciar o ensaio, use um fundo a aproximadamente **80–100 cm** e um alvo móvel a **35–50 cm**. São distâncias iniciais para conferir experimentalmente, não uma calibração pronta. Evite colocar o objeto encostado na sonda.
6. Ligue e observe a distância no Monitor Serial. O firmware atualizado mostra cada resposta válida e avisa após cinco leituras sem eco.
7. O limiar inicial é **60 cm**. Fundo acima dele deve gerar `AUSENCIA`; alvo abaixo deve gerar `PRESENCA`. Após cinco leituras consistentes o estado local estabiliza; o servidor ainda aplica seus tempos de confirmação.
8. Se aparecer “sem eco válido”, confira ligações, sonda conectada ao módulo, alimentação, modo do sensor, ângulo e tamanho do alvo. Um carrinho pequeno pode não refletir bem; use uma placa plana presa atrás dele.
9. Repita nas três vagas. Evite apontar uma sonda para outra; teste individualmente para identificar interferência antes de operar todas juntas.

**Sem eco não significa vaga vazia.** A condição inicial “livre” exige um eco válido do fundo. Retirar o alvo para o sensor olhar para o espaço sem retorno pode manter a vaga indisponível.

Abra `/hardware`. Para seguir ao vídeo, as três vagas precisam apresentar leitura **válida, recente e disponível**. Se uma placa funciona no serial mas está offline no painel, o problema está no caminho Wi-Fi/MQTT, não na interpretação da distância.

## 6. Iniciar Python e escolher a Brio 100

Para usar varias cameras ao mesmo tempo, consulte [MULTIPLAS_CAMERAS.md](MULTIPLAS_CAMERAS.md). No menu, C configura os pontos e M inicia o conjunto. O roteiro abaixo continua usando uma camera fixa na A-02.

1. Fixe a Brio olhando somente para **A-02**, com boa luz, placa frontal e letras grandes. Com uma webcam fixa, a entrada será manual; A-01/A-03 têm presença pelo sensor.
2. Feche o aplicativo Câmera do Windows, Teams e qualquer programa que esteja usando a webcam.
3. No menu escolha **4 — Iniciar câmera da A-02**.
4. Aparecerá uma prévia. Se for a câmera interna, clique na janela da imagem e pressione **N** para passar à próxima. Quando aparecer a Brio, pressione **S**. **ESC** cancela a seleção.
5. Aguarde o carregamento do EasyOCR. Na CPU pode levar tempo. Depois aparecerá a janela **Smart Parking - LPR**. Mantenha a janela do terminal aberta.
6. No diagnóstico, a câmera **A-02** deve ficar online. As outras câmeras podem continuar offline neste arranjo: nenhuma webcam foi configurada nesses pontos.
7. Posicione um cartão de placa na A-02, parado e legível, para o ensaio descrito adiante. O leitor exige duas reconhecidas iguais seguidas. Veja a placa sobreposta à imagem e a mensagem no terminal; estar online sozinho não prova leitura correta.
8. Para encerrar, clique na janela de imagem e pressione **ESC**. Aguarde o programa liberar a câmera. Para reiniciar, use a opção 4 novamente.

Você não precisa abrir um editor Python nem instalar pacotes em cada uso. O atalho executa o Python do ambiente já preparado.

Comando equivalente, para quem já sabe qual índice é a Brio (troque 1 se necessário):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local A-02 -Camera 1
```

Para testar apenas a captura, sem OCR e sem enviar leituras ao servidor:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\ferramentas\selecionar_camera.py --diagnostico
```

## 7. Ensaiar o fluxo completo antes de gravar

Separe cartões **ABC1D23** e **DEF4G56**, dois carrinhos/alvos e etiquetas A-01/A-02/A-03. Você pode usar [os cartões para impressão](../../apresentacao/PLACAS-PROTOTIPO.html). Se usar outras placas, mantenha sete caracteres no padrão aceito.

### 7.1. Preparar o início do ensaio

1. Deixe apenas os fundos dos sensores, sem os alvos de presença. Mantenha as placas de texto fora do enquadramento da câmera até a entrada ser cadastrada.
2. Inicie o servidor, confira os três sensores no diagnóstico e inicie o leitor da Brio na A-02.
3. Aguarde o painel mostrar **as três vagas livres e disponíveis**. Uma vaga em vacância precisa de **120 s de ausência válida e estável** antes de ser oferecida novamente.
4. Abra três abas: painel, `/cancela` e `/hardware`.
5. Não retire tickets antecipadamente. Se houver reservas de outro ensaio, reiniciar o servidor não as cancela: conclua os ciclos daqueles tickets. Não apague o banco.

### 7.2. Criar duas entradas

1. Em `/cancela`, digite **ABC1D23** e clique **RETIRAR TICKET**.
2. Com A-01 livre e disponível, o sistema deve reservar **A-01**. Anote o código SP... exibido.
3. Clique **Abrir o app do motorista deste ticket** e mantenha essa aba aberta.
4. Volte à cancela, digite **DEF4G56** e retire o segundo ticket.
5. Com a situação inicial correta, ele recebe **A-02**. Abra também o aplicativo desse ticket.
6. Se receber vagas diferentes, pare e confira reservas e disponibilidade. O roteiro depende dessa condição inicial, não de forçar um resultado no banco.

### 7.3. Demonstrar ocupação da vaga errada e realocação

1. O veículo **ABC1D23**, que recebeu A-01, será colocado de propósito na **A-02**.
2. Coloque seu alvo diante do sensor da A-02, na distância de presença, e deixe o cartão **ABC1D23** legível para a Brio. Apresente sensor e cartão juntos, para a identidade chegar durante a confirmação da presença.
3. Mantenha o conjunto parado. No serial, a distância deve ficar abaixo do limiar; no terminal OCR, a placa reconhecida deve ser ABC1D23.
4. Aguarde a confirmação de presença, configurada em **10 s**, além do tempo necessário ao reconhecimento real. Não prometa ao vídeo que tudo ocorre em exatamente 10 s: sensor, OCR e rede participam.
5. Confira no painel e nos aplicativos: ABC1D23 passa a ocupar A-02; o ticket de DEF4G56 perde aquela reserva e recebe outra vaga livre e válida, normalmente **A-01** neste cenário inicial.
6. Mostre a mudança no aplicativo de DEF4G56 e seu histórico. A tela recebe a atualização pelo servidor.
7. Coloque o alvo de **DEF4G56** na vaga indicada pelo aplicativo, normalmente A-01, e apresente a placa à câmera configurada para essa vaga. O modo físico exige presença e identificação da placa para confirmar o estacionamento. Use outra câmera ou reposicione e reconfigure a câmera para A-01; somente a reserva não comprova a identidade.
8. Mostre A-02 ocupada por ABC e A-01 ocupada por DEF. A-03 permanece livre neste roteiro.

Se a identificação OCR vier errada, não diga que o resultado confirmou a placa: corrija foco, tamanho, luz e enquadramento e confira os eventos. Uma leitura reconhecida tarde pode produzir uma sequência diferente de eventos, que deve ser conferida no histórico.

### 7.4. Demonstrar saída e concluir o ciclo

1. Retire o alvo de presença e o cartão de ABC da A-02. O sensor deve voltar a medir o fundo, com distância válida acima do limiar.
2. Mostre a transição de **vacância/cooldown** no painel. Aguarde **120 s** de ausência estável; não desligue o ESP32 para representar saída.
3. Confira a liberação da A-02 e a saída do ticket correspondente no aplicativo.
4. Retire também DEF da A-01 e repita a espera.
5. Ao final, confira todas livres/disponíveis e nenhum ticket do ensaio pendente. Assim você pode repetir sem apagar registros.

## 8. Roteiro para gravar o vídeo

Faça primeiro um ensaio completo sem gravação. No vídeo, mantenha visíveis os efeitos físicos e as telas correspondentes:

| Cena | O que filmar | O que comprovar |
| --- | --- | --- |
| 1 | Mesa com etiquetas, ESP32, sensores, alvos e Brio | A montagem real e a câmera voltada para A-02 |
| 2 | Diagnóstico e painel inicial | Modo físico, sensores válidos e três vagas disponíveis |
| 3 | Cadastro de ABC1D23 e DEF4G56 | Tickets distintos e reservas A-01/A-02 |
| 4 | ABC colocado na A-02, cartão visível e leitor OCR | Distância de presença e identificação correta |
| 5 | Painel e app de DEF | Ocupação indevida detectada e nova reserva atribuída |
| 6 | DEF colocado na nova vaga | Presença confirmada e aplicativo atualizado |
| 7 | Retirada de um alvo, mantendo o fundo | Vacância, espera de 120 s e liberação real |
| 8 | Eventos do banco e backup | Persistência do que aconteceu |

Se editar a espera de 120 s para encurtar o vídeo, informe o corte e mostre o antes/depois com os horários. Mantenha senhas e `config.h` fora do enquadramento. Use o celular para filmar a bancada: não abra outro aplicativo que dispute a Brio com o leitor OCR.

Para mostrar o aplicativo no celular, conecte-o à mesma rede e abra `http://192.168.0.4:3001/app`, se esse ainda for o IP do notebook. Digite o código SP... do ticket. No celular, `localhost` aponta para o próprio celular e não funciona para acessar o notebook. Se o roteador isolar clientes Wi-Fi, use as abas do próprio notebook para o ensaio até ajustar a rede.

## 9. Consultar banco e executar Python

### Banco de dados

1. Com o servidor ativo, escolha **2 — Consultar banco de dados** no menu.
2. Clique **Vagas**, **Tickets**, **Fila**, **Eventos** ou **Leituras**.
3. Clique **Executar / Atualizar** para obter os dados atuais. A janela de consulta não atualiza sozinha.
4. A ferramenta é somente leitura. O banco real fica em `%LOCALAPPDATA%\SmartParkingPrototipo\smartparking-hardware.db`.
5. Escolha **3 — Fazer backup do banco**, com o servidor ainda ativo. O arquivo vai para `%LOCALAPPDATA%\SmartParkingPrototipo\backups`.

Exemplo para consultar as vagas na caixa SQL:

```sql
SELECT id, status, ticketId FROM spots ORDER BY id;
```

Exemplo de eventos:

```sql
SELECT * FROM parking_events ORDER BY id DESC LIMIT 30;
```

Não altere as tabelas para forçar o resultado da apresentação. O servidor mantém estado também em memória e em `operational_state`. Não apague `.db`, `.db-wal`, `.db-shm` nem `config.json` para reiniciar o ensaio. O backup via API é consistente mesmo com o banco aberto.

### Python

Na pasta do projeto, abra PowerShell pela barra de endereço do Explorador. Para ver a versão do ambiente preparado:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 --version
```

Para consultar SQLite pelo terminal:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\ferramentas\banco.py --sql "SELECT id,status,ticketId FROM spots ORDER BY id"
```

O atalho usa `%LOCALAPPDATA%\SmartParkingPrototipo\python\Scripts\python.exe`. Não depende de digitar `python` no PATH nem de ativar o ambiente manualmente. O guia [GUIA_DESTE_COMPUTADOR.md](GUIA_DESTE_COMPUTADOR.md) tem outras consultas e detalhes.

## 10. Se algo não funcionar

| Sintoma | O que conferir |
| --- | --- |
| ZIP ou SHA256 ausente | Copie a pasta `pacote` inteira da instalação verificada; não renomeie qualquer ZIP nem fabrique o checksum |
| LED aceso, mas nenhuma COM do ESP32 | Cabo de dados, outra USB e dispositivo reconhecido no Windows; Bluetooth não é a porta da placa |
| Só aparecem mensagens Wi-Fi | Grave a versão atualizada; Monitor Serial 115200; abra o `.ino` gerado para a vaga correta |
| Cinco leituras sem eco | Alvo plano e largo, distância útil, GND, TRIG5, ECHO18, alimentação, adaptação de nível e modo da revisão do sensor |
| Wi-Fi não conecta | Nome/senha atuais, sinal, rede de 2,4 GHz; firmware já espera 30 s antes de nova tentativa |
| Wi-Fi conecta, mas MQTT falha | Servidor iniciado, IPv4 atual do notebook em `config.h`, porta 1883, credenciais locais iguais às do servidor, perfil Privado e regra do firewall |
| Uma placa derruba a outra | Identificadores repetidos: grave cada sketch A-01/A-02/A-03 na placa correspondente |
| Painel mostra livre, mas não oferece vaga | No modo físico, precisa também de sensor válido e recente. Confira `/hardware` e os 120 s de vacância |
| A-01 ainda em vacância | Mantenha o sensor online, com eco válido do fundo, e aguarde os 120 s; desligar a placa não libera a vaga |
| Imagem da câmera interna | Na opção 4, pressione N na prévia até aparecer a Brio; S seleciona |
| Webcam não abre | Feche Camera/Teams/outro OCR; reconecte USB; confira permissão de câmera para aplicativos da área de trabalho no Windows |
| Webcam online sem reconhecer placa | Fundo simples, luz, letras grandes, cartão frontal e imóvel; confira texto sobreposto e terminal |
| OCR lê, mas servidor rejeita | Veja a mensagem no terminal: modo físico, chave local, ponto A-02 e estado da vaga/ticket; não confunda leitura visual com associação aceita |
| Não realoca como esperado | Confira tickets/reservas iniciais, placa realmente reconhecida e outra vaga livre com sensor saudável; se nenhuma alternativa existir, o prejudicado vai à fila |
| Celular não conecta | Mesma rede, IP do notebook em vez de localhost, perfil Privado e ausência de isolamento Wi-Fi |

## 11. Encerrar

1. Conclua as saídas e aguarde as liberações se pretende repetir o ensaio depois.
2. Encerre o leitor com ESC na janela da imagem.
3. Faça backup pela opção 3, enquanto o servidor está ativo.
4. Escolha **9 — Parar protótipo físico** no menu.
5. Desligue a alimentação dos ESP32 ao terminar.

Fechar o menu sozinho não encerra o servidor. Reiniciar o computador preserva o histórico e os prazos: reservas sem estacionamento expiram 2 minutos após a emissão, inclusive durante a parada. Na próxima execução, volte a conferir sensor, câmera e disponibilidade antes de retirar novos tickets. Veja também [Prazo e acesso do motorista](PRAZO_E_ACESSO_MOTORISTA.md).
