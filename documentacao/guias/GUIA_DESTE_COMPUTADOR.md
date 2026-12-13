# Smart Parking — como usar este computador

**Organização atual:** na pasta principal, abra **INICIAR.cmd**. Os atalhos individuais ficam em `atalhos/`; os comandos PowerShell ficam em `scripts/`. Os caminhos dos exemplos partem da pasta principal do projeto.

Preparação iniciada em 9 de dezembro de 2026. A origem é `D:\sp-allinone`, em um pendrive. A instalação local para usar sem o pendrive fica em `%LOCALAPPDATA%\SmartParkingPrototipo\projeto`, neste usuário `C:\Users\lekla\AppData\Local\SmartParkingPrototipo\projeto`. Atualização: você informou que montou os periféricos e usará o Wi-Fi doméstico para gravar o vídeo. Siga primeiro o [guia do fluxo completo](FLUXO_COMPLETO_BANCADA.md), que registra a situação atual e a seleção da Brio 100. Os relatórios anteriores descrevem o momento da preparação inicial.

## 1. O que abrir no dia a dia

1. Aperte **Windows + E** para abrir o Explorador.
2. Clique na barra de endereço, digite `%LOCALAPPDATA%\SmartParkingPrototipo\projeto` e pressione Enter. Você também pode abrir o atalho **Smart Parking** na área de trabalho.
3. Abra **INICIAR.cmd** e escolha **1 — Iniciar protótipo físico**.
4. Aguarde a mensagem **PRONTO**. A primeira extração demora mais; nas próximas vezes o pacote é reutilizado.
5. Abra `http://localhost:3001` no navegador.
6. Abra outra aba com `http://localhost:3001/hardware`.
7. Confira **hardware**, três vagas, confirmação de 10 segundos e vacância de 120 segundos.
8. Sem placas conectadas, os sensores ficam indisponíveis e nenhuma vaga é ofertada. Isso é esperado. O status interno `free` no banco não significa que uma vaga está disponível: no modo físico também é necessária uma leitura válida e recente.

Não é necessário iniciar MySQL, PostgreSQL ou Mosquitto. O backend inclui o broker MQTT e abre o banco SQLite. Node vem dentro do ZIP. Não execute `npm install` para usar o pacote portátil.

Os arquivos abaixo ficam na pasta **atalhos** e podem ser abertos com dois cliques:

| Arquivo | Resultado |
| --- | --- |
| INICIAR-PROTOTIPO.cmd | Inicia a operação física |
| ABRIR-BANCO.cmd | Abre a consulta gráfica do SQLite |
| BACKUP-BANCO.cmd | Cria backup consistente do banco físico |
| CAMERA-A02.cmd | Mostra prévia para escolher a webcam e inicia OCR associado à A-02 |
| CONFIGURAR-PLACAS.cmd | Pede Wi-Fi e IPv4 e prepara três sketches individuais |
| ABRIR-ARDUINO.cmd | Abre o editor Arduino no sketch de referência |
| PARAR-PROTOTIPO.cmd | Encerra os processos identificados da versão física padrão |

Esses atalhos novos ficam fora do ZIP e executam ferramentas desta pasta. O backend e as telas continuam sendo os compilados do pacote. Alterar o código-fonte não atualiza automaticamente o ZIP.

## 2. Abrir o PowerShell no lugar certo

1. Na pasta do projeto, clique na barra de endereço do Explorador.
2. Digite `powershell` e pressione Enter.
3. Deve abrir uma janela cujo caminho termina em `SmartParkingPrototipo\projeto>`.
4. Se abriu em outra pasta, digite:

```powershell
Set-Location "$env:LOCALAPPDATA\SmartParkingPrototipo\projeto"
```

Cole somente o comando, sem copiar o texto `PS ...>` junto. Pressione Enter depois de colar. Se um comando informar erro, leia a mensagem antes de continuar. Para cancelar um programa em execução nessa janela, use **Ctrl+C**.

Os exemplos abaixo chamam `powershell.exe -ExecutionPolicy Bypass` somente para a execução indicada. Não é preciso mudar a política permanente do Windows.

## 3. Onde ficam os dados

Aperte **Windows + R**, cole `%LOCALAPPDATA%\SmartParkingPrototipo` e pressione Enter.

Neste usuário, a pasta corresponde a:

```text
C:\Users\lekla\AppData\Local\SmartParkingPrototipo
```

| Item | Finalidade |
| --- | --- |
| smartparking-hardware.db | Dados do protótipo físico |
| smartparking-demo.db | Dados da simulação; existe somente depois que esse modo for iniciado |
| config.json | Usuário/senha MQTT e chave HTTP gerados neste computador |
| backups | Backups consistentes |
| python | Ambiente Python exclusivo do projeto |
| firmware | Sketches individuais gerados para as três placas |

Os arquivos `.db-wal` e `.db-shm` podem aparecer enquanto o banco é usado. Não apague esses arquivos. Não copie apenas o `.db` aberto para fazer backup. Não apague o banco nem o `config.json` para repetir um ensaio.

## 4. Consultar o banco pela janela gráfica

1. Inicie o protótipo.
2. Abra **atalhos/ABRIR-BANCO.cmd**.
3. A janela mostra o caminho do banco no topo.
4. Clique em **Vagas** para ver `id`, `status` e `ticketId`.
5. Clique em **Tickets** para ver os registros de entrada. Nenhum ticket antes do primeiro cadastro é normal.
6. Clique em **Fila** para consultar os tickets que perderam a reserva sem alternativa.
7. Clique em **Eventos** para o histórico operacional.
8. Clique em **Leituras** para as mensagens aceitas dos dispositivos.
9. Clique em **Executar / Atualizar** para refazer a consulta. Essa janela não se atualiza sozinha.
10. Feche pelo X quando terminar; isso não encerra o servidor.

Você também pode substituir o texto SQL da caixa e clicar em **Executar / Atualizar**. Exemplos:

```sql
SELECT id, status, ticketId FROM spots ORDER BY id;
```

```sql
SELECT id, placa, status, entradaTs FROM tickets ORDER BY entradaTs DESC;
```

```sql
SELECT spotId, eventType, ticketId, createdAt
FROM parking_events ORDER BY id DESC LIMIT 30;
```

```sql
SELECT deviceId, spotId, source,
       datetime(receivedAt / 1000, 'unixepoch', 'localtime') AS horario_local
FROM hardware_readings ORDER BY id DESC LIMIT 30;
```

A janela abre o banco em **somente leitura** e limita a exibição a 500 linhas. Ela rejeita comandos de escrita. `entradaTs` e `receivedAt` são timestamps em milissegundos; `createdAt` dos eventos usa a convenção UTC do SQLite. A consulta com `localtime` usa o fuso configurado no Windows.

### Por que não editar uma vaga diretamente por SQL?

O sistema mantém estado na memória e em `operational_state.data`, além das tabelas de consulta. Mudar só `spots` ou `tickets` pode criar divergência e ser sobrescrito pelo servidor. Para cadastrar uma placa, use `/cancela`; para mudar presença, use o sensor. Encerrar e reiniciar não cancela reservas. Para repetir a bancada, conclua os ciclos de ocupação e saída e espere a vacância.

Se precisar estudar comandos de alteração, faça isso em uma cópia de backup separada, sem apontar o servidor para ela. Uma edição operacional ou restauração exige um procedimento específico; não basta substituir uma linha ou copiar um banco sobre outro em execução.

### Se preferir usar o DBeaver

Foi encontrado DBeaver em execução nesta máquina. Ele é opcional; a janela **atalhos/ABRIR-BANCO.cmd** não depende dele.

1. Faça um backup pelos passos da próxima seção e anote o caminho do arquivo criado.
2. No DBeaver, clique em **Banco de Dados / Database → Nova conexão / New Database Connection**.
3. Pesquise **SQLite**, selecione e clique em **Avançar / Next**.
4. No campo de arquivo/caminho do banco, selecione o **backup criado**, com extensão `.db`. Não escolha uma pasta, um arquivo `.jar` ou o `.db-wal`.
5. Nas opções de segurança da conexão, marque **Read-only connection / Somente leitura**.
6. Clique em **Testar conexão**. Se pedir o driver SQLite, permita o download oficial pelo próprio DBeaver; essa primeira etapa requer internet.
7. Clique em **Concluir / Finish**.
8. No navegador de bancos à esquerda, expanda a conexão e as tabelas. Abra `spots` ou `tickets` e a aba **Dados / Data**.
9. Para escrever uma consulta, abra o editor SQL da conexão, cole um dos `SELECT` acima e execute pelo botão da interface.

O backup mostra o instante em que foi criado. Para acompanhar as mudanças atuais, use a janela **atalhos/ABRIR-BANCO.cmd** com **Executar / Atualizar**. A conexão DBeaver não foi criada automaticamente, e o download de seu driver não foi validado nesta preparação. Referências: [SQLite no DBeaver](https://dbeaver.com/docs/dbeaver/Database-driver-SQLite/) e [conexão somente leitura](https://dbeaver.com/docs/dbeaver/Managing-security-restrictions-for-database-connection/).

## 5. Fazer backup

1. Deixe o protótipo físico ativo.
2. Abra **atalhos/BACKUP-BANCO.cmd**, ou clique em **Backup físico** na janela do banco.
3. Confira a resposta com o caminho `arquivo`.
4. Aperte Windows + R e abra `%LOCALAPPDATA%\SmartParkingPrototipo\backups`.
5. Confira o arquivo novo, com data/hora no nome.
6. Esse arquivo já concluído pode ser copiado para pendrive.

O backup usa a API do servidor, que usa a operação consistente do SQLite. Se aparecer erro de conexão, inicie o protótipo. Se aparecer erro de chave, confirme que está rodando o modo físico e que o `config.json` desta máquina não foi trocado. O botão sempre chama o servidor físico padrão na porta 3000.

## 6. Executar Python sem depender do comando global

O executável do ambiente é:

```text
C:\Users\lekla\AppData\Local\SmartParkingPrototipo\python\Scripts\python.exe
```

Você não precisa ativar o ambiente virtual. Use o atalho de terminal criado no projeto:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 --version
```

O resultado esperado é Python 3.11.9. Para conferir importações:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 -c "import cv2, easyocr, torch; print('Bibliotecas carregadas')"
```

Para consultar o banco no terminal:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\ferramentas\banco.py --sql 'SELECT id,status FROM spots'
```

Para abrir o interpretador, execute:

```powershell
& "$env:LOCALAPPDATA\SmartParkingPrototipo\python\Scripts\python.exe"
```

Quando aparecer `>>>`, você está dentro do Python. Experimente `print('Olá')`. Para sair, digite `exit()` e pressione Enter. Comandos PowerShell não devem ser digitados dentro do `>>>`.

Para executar um arquivo seu chamado `meu_script.py` na pasta do projeto:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\meu_script.py
```

Se precisar refazer a preparação das bibliotecas e modelos com internet:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1 -PythonExe "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe"
```

Não é necessário reinstalar a cada uso. `scripts/PREPARAR-CAMERA.ps1` é preparação; `scripts/INICIAR-CAMERA.ps1` é operação.

Se somente o download de modelos falhar, não é necessário reinstalar todas as bibliotecas. Retome com internet:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-MODELOS.ps1
```

Para conferir carregamento e OCR em uma imagem de texto criada pelo computador, sem webcam e sem envio HTTP:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\ferramentas\verificar_ocr.py
```

Esse teste informa explicitamente que usa imagem sintética. Não mede acurácia em cartões físicos.

## 7. Conectar e executar a webcam

1. Conecte sua webcam USB. Feche o aplicativo Câmera, Teams e outros que possam estar usando a imagem.
2. No Windows, procure **Configurações de privacidade da câmera** e confira que aplicativos da área de trabalho podem acessar a câmera.
3. Inicie **atalhos/INICIAR-PROTOTIPO.cmd** e abra `/hardware`.
4. Coloque a webcam para observar somente o ponto A-02 do roteiro.
5. Abra **atalhos/CAMERA-A02.cmd**.
6. Espere carregar o OCR. Deve aparecer a imagem.
7. Se abrir a câmera embutida do notebook, encerre o leitor antes de tentar o índice 1:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local A-02 -Camera 1
```

8. Abra `apresentacao/PLACAS-PROTOTIPO.html` no navegador e imprima os cartões, ou prepare um cartão físico legível com ABC1D23.
9. Mostre um cartão por vez, bem iluminado e focado. Confira a placa escrita no terminal e os registros no diagnóstico.
10. O leitor exige duas leituras iguais consecutivas. Câmera online não comprova leitura correta.
11. Para terminar, pressione Ctrl+C no terminal do leitor. Feche a janela de imagem se permanecer aberta.

Você também pode pressionar **Esc** com a janela da imagem selecionada para encerrar normalmente o leitor.

Uma placa reconhecida não cria presença sozinha. O sensor A-02 precisa detectar o alvo e o backend precisa confirmar. A câmera fixa em A-02 não identifica A-01 nem A-03. Nenhuma câmera foi conectada durante a preparação inicial.

Para testar uma foto sem enviar ao servidor, coloque `foto_placa.jpg` no projeto e execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\sensors\lpr\lpr_camera.py --image .\foto_placa.jpg
```

## 8. Preparar as três placas na rede definitiva

Como a rede da bancada ainda não foi definida, não há Wi-Fi real pré-gravado. Na rede correta:

1. Conecte o notebook ao Wi-Fi da bancada. Os ESP32 precisam de 2,4 GHz e comunicação com o notebook.
2. Abra PowerShell e execute `ipconfig`. No adaptador usado, anote o **Endereço IPv4**. Não use o endereço de VPN ou de outro adaptador.
3. Inicie o protótipo para garantir que `config.json` existe.
4. Abra **atalhos/CONFIGURAR-PLACAS.cmd**.
5. Digite o nome exato do Wi-Fi e pressione Enter.
6. Digite a senha; ela fica oculta na tela. Pressione Enter.
7. Digite o IPv4 do notebook, sem `http://` nem porta.
8. O script cria três pastas em `%LOCALAPPDATA%\SmartParkingPrototipo\firmware`: A-01, A-02 e A-03.
9. Cada pasta contém seu próprio `smart_parking\smart_parking.ino` e `config.h`. O identificador da vaga é diferente em cada uma. Credenciais existentes são preservadas; configurações anteriores dos sketches recebem uma cópia `.bak` antes da substituição.

O script não grava nenhuma placa. Os arquivos gerados contêm senhas em texto para o compilador; não os compartilhe. Se mudar a rede ou o IPv4, refaça a configuração e grave novamente as três placas.

### Compilar e gravar

1. Deixe sensor e fios externos desconectados durante a primeira gravação.
2. Conecte apenas o ESP32 A-01 usando cabo de dados.
3. Descubra sua COM: compare a lista de portas antes/depois de conectar. COM3 e COM4 já existiam sem seus periféricos; não presuma que sejam os ESP32.
4. Execute, substituindo COM5 pela porta real:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\GRAVAR-ESP32.ps1 -Vaga A-01
```

Esse comando somente compila. Para compilar e enviar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\GRAVAR-ESP32.ps1 -Vaga A-01 -Porta COM5 -Gravar
```

Se a compilação disser que `SP_WIFI_SSID`, `SP_SPOT` ou outras definições `SP_` não existem, confira se abriu o sketch **gerado da vaga**, com seu `config.h` na mesma pasta. O sketch de referência sem configuração local pode encontrar um `config.h` de outra biblioteca. Para validar somente as ferramentas, sem rede real, use `scripts/VERIFICAR-FIRMWARE.ps1`: ele cria uma cópia temporária com a configuração de exemplo, sem gravar hardware.

5. Aguarde terminar; não retire o cabo durante o upload.
6. Etiquete a placa A-01, desconecte-a e repita com A-02 e A-03, mudando `-Vaga` e a porta real.
7. Para acompanhar a placa no terminal, feche qualquer outro Monitor Serial e execute:

```powershell
& .\.setup\arduino-cli\arduino-cli.exe monitor --port COM5 --config baudrate=115200
```

8. Use Ctrl+C para sair do monitor antes de outro upload.

Se preferir Arduino IDE, abra **atalhos/ABRIR-ARDUINO.cmd** e depois **Arquivo → Abrir** para selecionar o sketch gerado da vaga correta dentro de `%LOCALAPPDATA%\SmartParkingPrototipo\firmware`. O sketch de referência que abre inicialmente não tem suas credenciais. Selecione **ESP32 Dev Module**, a porta correta e Monitor Serial em **115200**. Não use o mesmo identificador de vaga nas três placas.

Compilar é verificação de software. Upload, leitura do sensor e comunicação real só podem ser confirmados depois que você conectar e testar as placas. A referência de hardware aqui é ESP32 WROOM clássico; confirme o modelo antes de usar outro perfil.

A preparação usa Arduino CLI 1.6.0 e fixa o suporte ESP32 em **2.0.17**, para o WROOM clássico deste projeto. Ela não instala o pacote de 2,3 GB da versão 4.0.0. Consulte o relatório para confirmar a conclusão da instalação e a compilação. Não atualize o suporte no meio dos ensaios sem recompilar e testar.

Se uma instalação das ferramentas for interrompida, retome com internet, sem outra instalação Arduino ocorrendo ao mesmo tempo:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-ESP32.ps1
```

Para repetir a verificação de software das 46 asserções no banco temporário, usando as dependências completas do pacote:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\VERIFICAR-SOFTWARE.ps1
```

Esse teste usa API 3300/MQTT 2883 e dados temporários. Não comprova funcionamento dos sensores nem usa o banco operacional. As dependências encontradas em `backend/node_modules` do código-fonte estão incompletas; não use essa pasta como evidência de ambiente de desenvolvimento pronto.

## 9. Rede e firewall

A regra autorizada é **SmartParking-Bancada-TCP**: TCP 1883, 3000 e 3001, somente origem `LocalSubnet` e perfil `Private`. Confira o resultado no relatório desta máquina.

Na rede confiável da bancada, abra **Configurações → Rede e Internet → propriedades da conexão** e selecione **Privada**, se apropriado. A preparação não muda o perfil de outras redes. Redes de visitantes podem impedir comunicação entre clientes mesmo com a regra do firewall.

No celular use `http://IP_DO_NOTEBOOK:3001/app`, substituindo pelo IPv4 real. `localhost` no celular aponta para o celular. A porta 3000 também precisa estar acessível. Não configure encaminhamento dessas portas no roteador para a internet.

## 10. Encerrar, reiniciar e localizar erros

1. Encerre primeiro o leitor da câmera com Ctrl+C.
2. Faça backup se concluiu um ensaio.
3. Abra **atalhos/PARAR-PROTOTIPO.cmd** para encerrar a versão física padrão deste pacote. O script confere caminho do executável e PIDs registrados; não mata todos os processos Node.
4. Para voltar, abra **atalhos/INICIAR-PROTOTIPO.cmd**. Os dados continuam no banco.

O encerrador atende a extração física padrão deste ZIP. Se estiver usando outra versão, modo demo ou extração com sufixo, confira os PIDs e caminhos do inicializador; não encerre processos indiscriminadamente.

Logs da versão preparada:

```text
%LOCALAPPDATA%\SPDemo\9F10B066C32E-hardware\logs
```

Abra `backend-error.log`, `backend.log`, `frontend-error.log` e `frontend.log` com o Bloco de Notas. Se a API abre mas o site não, confira os logs do frontend. Se nenhum abre, execute o inicializador pelo PowerShell para ler a mensagem. Se a câmera falhar, confira o terminal dela, o índice, permissões e outros programas usando o dispositivo.

## 11. Primeiro ensaio físico

Antes de energizar, siga `documentacao/guias/MANUAL_MONTAGEM_E_TESTE.md`: revisão/modo do AJ-SR04M, divisor de ECHO quando necessário, alimentação, GND e pinagem. Não faça mudanças elétricas com o circuito ligado.

1. Ligue um conjunto e confirme mensagens válidas; depois acrescente os outros dois.
2. Confira as três vagas disponíveis no diagnóstico, com eco válido do fundo e sem alvo presente.
3. Cadastre ABC1D23 em `/cancela`; deve receber A-01.
4. Cadastre DEF2G34; deve receber A-02.
5. Abra o acompanhamento dos dois tickets.
6. Coloque o alvo e o cartão ABC1D23 na A-02, observada pela webcam.
7. Confira reconhecimento de placa e presença, depois aguarde confirmação.
8. Observe ABC em A-02 e DEF realocado para A-01, se ela continuar ofertável.
9. Para saída, retire o alvo e aguarde os 120 segundos de vacância com sensor saudável.

Registre o que observou, com data e condições. A instalação dos programas não comprova desempenho do sensor nem reconhecimento de cartões reais.

Fontes dos instaladores: [Python 3.11.9](https://www.python.org/downloads/release/python-3119/), [Arduino CLI](https://docs.arduino.cc/arduino-cli/installation), [Arduino IDE](https://github.com/arduino/arduino-ide/releases), [suporte ESP32 oficial](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html).

## 12. Se aparecer “wifi:sta is connecting, return error”

O firmware foi ajustado para aguardar a tentativa em andamento e encerrar a anterior antes de iniciar outra. Ele mostra mensagens `[WiFi]` e `[MQTT]` no Monitor Serial, sem imprimir senhas. A validação dessa revisão usa o suporte ESP32 4.0.0 encontrado na máquina; os registros anteriores com 2.0.17 permanecem como histórico.

1. Abra `sensors/esp32/smart_parking/smart_parking.ino` da cópia local pelo Arduino IDE. Se já estava aberto durante a atualização, reabra para carregar o código atual.
2. Abra a aba **config.h** da mesma pasta. Ela contém Wi-Fi, IP do notebook, porta MQTT e identificação da vaga. O `config.json` do servidor é outro arquivo: não é onde se configura o Wi-Fi do ESP32.
3. Na rede observada durante a correção, o notebook estava em **192.168.0.4**, portanto o host MQTT foi preenchido com esse endereço e a porta **1883**. Se mudar de rede ou de IP, confira novamente com `ipconfig`.
4. A configuração preparada nessa pasta é **A-01**. Para as outras vagas, gere sketches individuais pelo menu **6 — Configurar as três placas**.
5. Inicie o servidor pelo menu **1 — Iniciar protótipo físico**.
6. Selecione a placa ESP32 WROOM e a porta real, envie o programa e abra o Monitor Serial em **115200**.
7. Espere a mensagem `[WiFi] Conectado. IP do ESP32: ...`, seguida de `[MQTT] Conectado ao servidor.`.
8. Se continuar falhando, anote as linhas com **motivo=** ou **codigo=**. Elas permitem separar falha de Wi-Fi de falha de acesso ao servidor. Não é necessário compartilhar senhas para esse diagnóstico.

O teste de compilação desta correção não substitui a observação dessas mensagens na placa real.
