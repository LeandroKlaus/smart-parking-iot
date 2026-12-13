# Instalar Python/OCR, suporte Espressif e PubSubClient neste computador

Conferência de 12 de dezembro de 2026. Projeto em `E:\sp-allinone`, Windows 11 x64. Estes passos são para você executar. A atualização do artigo não instalou essas ferramentas nem gravou placas.

## 1. Antes de começar

1. Mantenha o computador ligado à energia e conectado à internet.
2. Mantenha o pendrive conectado durante os procedimentos que usam o projeto.
3. Desconecte os ESP32 para preparar as ferramentas. A instalação não precisa de sensor ou placa conectados.
4. Abra o Explorador com **Windows + E**.
5. Entre em `E:\sp-allinone`. Se a letra do pendrive mudar, use a letra real em todos os comandos.
6. Clique na barra de endereço do Explorador, digite `powershell` e pressione Enter.
7. Confira o caminho mostrado no terminal. Para entrar explicitamente na pasta, execute:

```powershell
Set-Location -LiteralPath 'E:\sp-allinone'
```

8. Execute os comandos deste guia um por vez. Copie apenas o conteúdo dos blocos.
9. Aguarde o retorno da linha de comando antes de iniciar o passo seguinte. Um download ainda em andamento não é erro.
10. Se houver erro, pare e guarde a primeira mensagem completa. Não avance só porque uma etapa anterior terminou com sucesso.

## 2. Instale o Python esperado pelo preparador

O preparador do projeto foi escrito para Python 3.11 ou outro executável explicitamente compatível. Para reproduzir a preparação descrita no projeto, este guia usa o instalador Python 3.11.9 x64 já disponível. Essa é uma versão de compatibilidade do ambiente, não uma afirmação de que seja a versão Python mais recente.

1. No Explorador, abra `E:\sp-allinone\.setup\downloads`.
2. Localize **`python-3.11.9-amd64.exe`**.
3. Esse arquivo foi encontrado e sua assinatura digital Python Software Foundation foi conferida como válida nesta revisão.
4. Dê dois cliques nele.
5. Na tela inicial, confira que o instalador é do Python 3.11 de 64 bits.
6. O caminho padrão por usuário esperado neste guia é `%LOCALAPPDATA%\Programs\Python\Python311`. Observe o caminho mostrado pelo instalador.
7. Use **Install Now** para a instalação padrão. Mantenha o componente pip instalado. Não é necessário mudar o PATH para usar os caminhos completos deste guia.
8. Se o Windows pedir permissão, confira a origem Python Software Foundation antes de aceitar.
9. Aguarde a mensagem **Setup was successful** e clique em **Close**.
10. Se a tela mostrar Modify/Repair em vez de uma nova instalação, a versão pode já estar instalada; confira primeiro o executável e o teste abaixo.
11. Feche o PowerShell antigo e abra outro na pasta do projeto.
12. Execute:

```powershell
& "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe" --version
```

13. O resultado esperado é `Python 3.11.9`.
14. Confira o pip dessa instalação:

```powershell
& "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe" -m pip --version
```

15. Deve aparecer uma versão de pip associada à instalação Python311.
16. Se disser que o arquivo não existe, confira o caminho selecionado no instalador. Não substitua silenciosamente pelo Python 3.14 que já existia: use o executável que você acabou de instalar.

Referência: [Python 3.11.9, página oficial](https://www.python.org/downloads/release/python-3119/). O instalador usado aqui já está na pasta; você não precisa baixar uma segunda cópia.

## 3. Aproveite os modelos de OCR já baixados

Os arquivos `craft_mlt_25k.zip` e `english_g2.zip` existem em `.setup\downloads`. Seus modelos internos foram conferidos contra os hashes esperados pelo preparador. Extraí-los agora permite ao script reconhecer o cache local e evita tentar retomar um download que já terminou.

1. No PowerShell da pasta do projeto, crie a pasta de modelos:

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.EasyOCR\model" | Out-Null
```

2. Extraia o modelo de detecção:

```powershell
Expand-Archive -LiteralPath '.\.setup\downloads\craft_mlt_25k.zip' -DestinationPath "$env:USERPROFILE\.EasyOCR\model" -Force
```

3. Extraia o modelo de reconhecimento:

```powershell
Expand-Archive -LiteralPath '.\.setup\downloads\english_g2.zip' -DestinationPath "$env:USERPROFILE\.EasyOCR\model" -Force
```

4. Confira os arquivos:

```powershell
Get-ChildItem -LiteralPath "$env:USERPROFILE\.EasyOCR\model"
```

5. Devem existir `craft_mlt_25k.pth` e `english_g2.pth`.
6. Extrair esses arquivos não instala EasyOCR. As bibliotecas serão instaladas na próxima etapa.

## 4. Crie o ambiente do projeto e instale as bibliotecas

1. Ainda na pasta `E:\sp-allinone`, execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1 -PythonExe "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe"
```

2. O argumento `-PythonExe` seleciona explicitamente a instalação correta, sem depender do launcher antigo `py`.
3. Aguarde a criação do ambiente virtual, a instalação de pip, PyTorch CPU, torchvision, EasyOCR, NumPy e OpenCV com interface gráfica.
4. Os downloads podem ser grandes. Não feche o terminal enquanto eles estiverem em andamento.
5. O preparador também verifica os modelos e tenta carregá-los localmente.
6. Procure as mensagens **Modelos locais carregados sem download** e **Preparação concluída**.
7. O ambiente ficará em `%LOCALAPPDATA%\SmartParkingPrototipo\python`. Cada computador precisa da própria preparação.
8. Não é necessário ativar o ambiente manualmente para usar os scripts do projeto: eles chamam seu executável diretamente.
9. Confira importações e o carregamento offline do OCR:

```powershell
& "$env:LOCALAPPDATA\SmartParkingPrototipo\python\Scripts\python.exe" -c "import cv2, easyocr, torch, numpy; print('OpenCV:', cv2.__version__); print('PyTorch:', torch.__version__); print('NumPy:', numpy.__version__); easyocr.Reader(['en'], gpu=False, download_enabled=False); print('AMBIENTE OCR PRONTO')"
```

10. O resultado esperado é a mensagem **AMBIENTE OCR PRONTO**, depois das versões e do carregamento.
11. Isso comprova que o ambiente e o modelo carregam. Ainda falta testar captura e reconhecimento do cartão real.

### Se houver problema nesta etapa

| Mensagem/sintoma | Conferência |
| --- | --- |
| Executável Python311 não encontrado | Caminho real da instalação; o instalador pode ter usado outro diretório |
| `No module named pip` no Python recém-instalado | Componente pip da instalação; não chamar o Python 3.14 antigo por engano |
| Nenhuma distribuição compatível de torch | Versão/arquitetura do Python selecionado, conexão e primeira mensagem completa de pip |
| Falha ao baixar modelo | Confira se os arquivos da seção 3 foram extraídos no perfil do mesmo usuário que executa o leitor |
| Erro ao abrir janela OpenCV | Use o ambiente preparado pelo script; ele instala a variante com interface gráfica |
| Ambiente virtual antigo incompatível | O preparador reutiliza o ambiente existente; não apague pastas sem identificar qual instalação o criou |

## 5. Teste a webcam depois da preparação

1. Feche Câmera do Windows, Teams e outros programas que estejam usando a webcam.
2. Abra `INICIAR.cmd` e selecione **1** para iniciar o protótipo físico.
3. Aguarde a mensagem PRONTO e o painel.
4. No menu, **C** permite configurar câmeras e pontos com prévia; **M** inicia o leitor multicâmera configurado.
5. Para usar uma única webcam na A-02 pelo terminal, execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local 'A-02'
```

6. O seletor permite identificar a câmera. Confira visualmente a Brio 100, pois o Windows também registra uma câmera Iriun e os índices podem variar.
7. Aponte para um cartão fictício do projeto, com luz uniforme e nenhum outro cartão ao fundo.
8. Confira no terminal a placa reconhecida e o ponto A-02.
9. Abra `http://localhost:3001/hardware` e confira a comunicação do leitor.
10. Esc na janela de imagem encerra o leitor; aguarde o encerramento antes de abrir outro usando a mesma câmera.

A regra atual confirma o estacionamento do titular por presença mais identidade. Uma webcam fixa em A-02 não identifica automaticamente a placa de um veículo em A-01.

## 6. Instale Espressif e PubSubClient pelo preparador do projeto

Este é o caminho automatizado. O Arduino CLI já existe em `.setup\arduino-cli`. O script instala o core ESP32 2.0.17 quando ainda não existe um core, instala PubSubClient quando ausente e compila um sketch isolado de referência. A versão 2.0.17 é a escolha de compatibilidade do preparador, não a versão mais recente da Espressif.

1. Mantenha a internet conectada.
2. Deixe os ESP32 desconectados nesta preparação.
3. Abra PowerShell na pasta do projeto.
4. Execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-ESP32.ps1
```

5. Aguarde atualização de índices, downloads e instalação do compilador e ferramentas.
6. Aguarde a instalação da biblioteca PubSubClient.
7. Ao final, o script tenta compilar o firmware com uma configuração de exemplo em uma pasta temporária.
8. Procure **Firmware compilado com configuracao de exemplo isolada. Nenhuma placa foi gravada** e **Ferramentas preparadas e sketch compilado**.
9. Confira a plataforma instalada:

```powershell
& '.\.setup\arduino-cli\arduino-cli.exe' core list
```

10. Deve existir uma linha `esp32:esp32`, com a versão instalada.
11. Confira a biblioteca:

```powershell
& '.\.setup\arduino-cli\arduino-cli.exe' lib list
```

12. Deve existir uma linha **PubSubClient**.
13. Você não precisa executar também a instalação manual se esse caminho terminou com sucesso.

Referências: [suporte oficial Arduino-ESP32](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html) e [PubSubClient](https://github.com/knolleary/pubsubclient).

## 7. Como instalar pelo Arduino IDE, se preferir a interface gráfica

### 7.1. Abra o IDE

1. Abra `INICIAR.cmd`.
2. Selecione **5 — Abrir Arduino IDE**.
3. O atalho procura a instalação do perfil e, se ela não existir, usa `.setup\arduino-ide\Arduino IDE.exe`.
4. Aguarde o programa abrir. Nesta instalação, o sketchbook/configuração padrão do IDE e do CLI normalmente compartilha as ferramentas do usuário; confira se você tiver alterado caminhos personalizados.

### 7.2. Adicione Espressif

1. Abra **File/Arquivo → Preferences/Preferências**.
2. Procure **Additional Boards Manager URLs / URLs adicionais para gerenciadores de placas**.
3. Acrescente este endereço, preservando outros URLs que já estejam cadastrados:

```text
https://espressif.github.io/arduino-esp32/package_esp32_index.json
```

4. Confirme em OK.
5. Abra **Tools/Ferramentas → Board/Placa → Boards Manager/Gerenciador de Placas**, ou use o ícone correspondente da barra lateral.
6. Pesquise `esp32`.
7. Escolha **esp32 por Espressif Systems**.
8. Para reproduzir a configuração do preparador deste projeto, selecione **2.0.17** e clique em Install/Instalar.
9. Espere concluir. Se a versão já estiver instalada pelo script, apenas confira; não é necessário reinstalá-la.
10. Reinicie o IDE se necessário.

### 7.3. Instale PubSubClient

1. Abra **Tools/Ferramentas → Manage Libraries/Gerenciar Bibliotecas** ou o gerenciador na barra lateral.
2. Pesquise `PubSubClient`.
3. Confira o autor **Nick O'Leary**.
4. Clique em Install/Instalar. Se o IDE indicar que a biblioteca já está instalada, não precisa repetir.
5. Aguarde concluir.
6. A biblioteca WiFi utilizada no firmware vem com o core ESP32; não escolha outra biblioteca WiFi por semelhança de nome.

Referência dos menus: [instalação de bibliotecas no Arduino IDE](https://support.arduino.cc/hc/en-us/articles/5145457742236-Install-libraries-in-the-Arduino-IDE).

## 8. Prepare os dados corretos antes de gravar as placas

Instalar ferramentas não corrige automaticamente a configuração do firmware. A revisão encontrou no `config.h` principal IP e senha MQTT diferentes dos desta máquina.

1. Inicie o protótipo pela opção **1** do menu.
2. Na rede conferida em 12/12, o servidor está em `192.168.0.3`. Confirme o IPv4 novamente se tiver mudado de rede.
3. Selecione a opção **6 — Configurar as três placas**.
4. Informe o nome exato do Wi-Fi de 2,4 GHz usado pelos ESP32.
5. Informe a senha do Wi-Fi no campo protegido do terminal.
6. Informe o IPv4 do computador que executa o servidor, sem `http://` ou porta.
7. O script gera três sketches privados, com as credenciais MQTT locais, em:

```text
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-01\smart_parking
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-02\smart_parking
%LOCALAPPDATA%\SmartParkingPrototipo\firmware\A-03\smart_parking
```

8. Para abri-los, aperte Windows+R, cole o caminho desejado e pressione Enter.
9. Abra o `smart_parking.ino` da vaga correspondente. Não abra por engano uma cópia antiga do sketch principal.
10. Confira `SP_SPOT` em `config.h`: A-01, A-02 ou A-03, conforme a etiqueta física.
11. Conecte somente o ESP32 correspondente por um cabo USB de dados, ainda sem sensor para a primeira gravação.
12. No IDE, selecione a placa adequada ao WROOM-32 clássico; o compilador de referência do projeto usa o perfil genérico **ESP32 Dev Module**.
13. Selecione a porta COM que aparece ao conectar essa placa.
14. Clique em Verificar para compilar. Espere terminar sem erro.
15. Clique em Upload/Carregar para gravar. Se houver falha em Connecting, confira cabo/porta e use BOOT conforme o manual de montagem.
16. Espere o sucesso, desligue e etiquete a placa antes de repetir para a próxima vaga.
17. Não duplique o identificador da vaga nas três placas.

Este computador está na Ethernet. Isso pode funcionar com os ESP32 no Wi-Fi do mesmo roteador, desde que não haja isolamento. A opção A do menu tenta obter dados de uma conexão Wi-Fi no próprio computador e não substitui a configuração manual acima quando ele usa apenas cabo de rede.

## 9. Critérios para considerar a preparação concluída

- Python311 responde pelo caminho escolhido.
- O ambiente virtual carrega cv2, EasyOCR, PyTorch e NumPy.
- O modelo OCR carrega sem download e reconhece um cartão real.
- O Arduino lista o core ESP32 e PubSubClient.
- O firmware compila com configuração de exemplo e depois com a configuração correta de cada placa.
- Cada ESP32 gravado conecta ao servidor correto e aparece com leitura válida em `/hardware`.
- Câmera e sensor observam o mesmo ponto quando a identidade é necessária.
- A rede permite acesso entre computador, ESP32 e celular, com firewall configurado para a rede de bancada.

As instalações são concluídas antes da montagem e do ensaio integral. Para os fios, divisores, distâncias e teste de realocação, continue em [MANUAL_MONTAGEM_E_TESTE.md](MANUAL_MONTAGEM_E_TESTE.md) e confira as regras recentes em [PRAZO_E_ACESSO_MOTORISTA.md](PRAZO_E_ACESSO_MOTORISTA.md).
