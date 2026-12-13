# Smart Parking — manual de montagem, instalação e teste completo

**Para quem nunca montou um circuito nem iniciou um servidor.** Referência: arquivos do projeto em 8 de dezembro de 2026. Ambiente: notebook Windows 10/11 de 64 bits, três ESP32, três sensores com sonda separada e uma webcam USB.

Leia uma etapa, execute, confira o resultado e só então avance. Não é necessário decorar comandos. Não altere o artigo para acompanhar tentativas de montagem; registre os resultados dos ensaios em uma folha separada.

**Identificação informada pelo proprietário durante a preparação deste manual:** sensor **AJ-SR04M**, com inscrições **5V, TRIG, ECHO, GND** e também **RX/TX**. A revisão e a configuração de modo ainda não foram conferidas. Confira se os três exemplares têm as mesmas inscrições.

**O que este manual consegue definir agora:** preparação do computador, configuração dos três ESP32, circuito de adaptação de ECHO de 5 V, disposição da bancada, câmera, interfaces e roteiro de testes. **O que ainda depende de conferência das peças:** revisão e modo do AJ-SR04M, orientação física dos pinos e disponibilidade de 5 V no pino da sua placa ESP32. Não existe uma ligação universal segura baseada apenas na cor da placa. Onde houver essa dependência, o manual indica a parada necessária. As partes de software podem ser preparadas enquanto ela é esclarecida.

## 1. O que você vai construir

Você vai marcar três espaços em uma mesa: **A-01**, **A-02** e **A-03**. Cada espaço terá um sensor e um ESP32 próprios. Um objeto colocado diante do sensor representa um veículo estacionado.

A webcam ficará fixa olhando para a **A-02**. Ela lerá um cartão com uma placa fictícia preso ao carrinho ou apoiado ao seu lado. Nesta montagem, a entrada será cadastrada manualmente na interface. Assim, uma única webcam basta para o roteiro principal de realocação. Não vamos atribuir a ela visão automática de todos os lugares.

O caminho da informação será:

```text
Objeto na vaga → sensor → ESP32 → Wi-Fi → MQTT no notebook
                                                ↓
Cartão da placa → webcam → leitor Python → servidor → SQLite
                                                ↓
                              painel e aplicativo do motorista
```

O sensor responde “há um objeto aqui?”. A câmera ajuda a responder “qual placa está aqui?”. O servidor cruza essas informações com a reserva, decide a vaga de cada ticket e atualiza as telas. O banco SQLite guarda os dados no notebook. Não há banco dentro do sensor ou do ESP32.

### 1.1. Pequeno dicionário

| Palavra | O que significa neste manual |
| --- | --- |
| ESP32 | Placa que executa o programa do sensor e envia informações por Wi-Fi |
| Sonda | Parte redonda do sensor que emite e recebe ultrassom |
| Placa azul do sensor | Circuito que liga a sonda ao ESP32 |
| Protoboard | Base de encaixe que permite ligar componentes sem soldar |
| Jumper | Fio com terminais para fazer uma ligação |
| Pino | Contato metálico de uma placa; o nome impresso identifica sua função |
| GPIO | Pino de sinal do ESP32; GPIO 5 é o pino identificado como 5 ou D5 nesta família de placas |
| GND | Referência elétrica comum do circuito, também chamada de terra do circuito |
| VCC | Alimentação positiva de um componente; a tensão exigida depende do componente |
| TRIG | Entrada do sensor usada para pedir uma medição |
| ECHO | Saída do sensor que informa o tempo da medição |
| Firmware | Programa gravado dentro do ESP32 |
| Upload | Transferência do firmware do computador para o ESP32 |
| COM | Nome que o Windows dá à porta de comunicação USB, como COM5 |
| IP | Endereço do notebook na rede, como 192.168.0.25; seu endereço pode ser outro |
| MQTT | Canal usado pelos ESP32 para enviar mensagens ao servidor |
| Backend | Servidor que recebe informações, aplica as regras e grava o banco |
| Frontend | Telas que você abre no navegador |
| OCR | Leitura de letras e números a partir da imagem da câmera |
| Ticket | Registro de entrada que liga uma placa a uma reserva |
| Terminal / PowerShell | Janela onde você digita os comandos escritos neste manual |
| Localhost | O próprio computador em que você abriu o navegador |
| Limiar | Distância que separa a classificação de presença da de ausência |

## 2. Separe e identifique todas as peças

### 2.1. Prepare a mesa

1. Escolha uma mesa seca, firme e iluminada.
2. Tire copos, moedas, ferramentas soltas e objetos metálicos da área dos circuitos.
3. Desconecte os ESP32 e os sensores de qualquer alimentação.
4. Separe fita adesiva, papel, caneta, régua ou trena e suportes para as sondas.
5. Deixe o notebook com carregador conectado e espaço para ventilação.
6. Se você estiver ensinando uma criança, um adulto deve conferir a ligação antes de energizar. A explicação é simples; um fio no lugar errado ainda pode danificar a placa.

Antes do ensaio, nas configurações do Windows procure **Energia e suspensão** ou **Energia e bateria → Tela e suspensão**. Para o período da bancada, evite a suspensão automática quando conectado à tomada e mantenha a tampa aberta. Se o notebook dormir, servidor e câmera param de atender. Depois do ensaio, restaure suas preferências de energia.

### 2.2. Reconheça o ESP32

1. Pegue a placa preta que tem uma blindagem metálica com a inscrição ESP32/WROOM, duas fileiras de pinos, dois botões e um conector USB.
2. Não retire a blindagem metálica.
3. Localize os botões **BOOT** e **EN**, quando assim identificados. EN reinicia a placa; BOOT pode ajudar na gravação.
4. Olhe a entrada USB. Na foto enviada, ela aparenta ser USB-C. Use o cabo que encaixa no seu conector; não force outro formato.
5. Procure as inscrições **D5/5**, **D18/18**, **GND**, **3V3** e **VIN/5V** nas bordas.
6. Não conte “o quinto pino” para encontrar GPIO 5. O número indica uma função, não a posição física na fileira.
7. Coloque uma etiqueta no primeiro ESP32: **ESP32 A-01**.
8. Etiquete os outros como **ESP32 A-02** e **ESP32 A-03**.
9. Deixe as etiquetas longe da antena e dos contatos. Não cubra a identificação dos pinos.

### 2.3. Reconheça o sensor

1. Pegue a sonda preta/redonda ligada por um cabo longo à placa azul.
2. Trate a sonda e a placa azul como um conjunto. A sonda não é ligada diretamente ao ESP32.
3. Com tudo desligado, leia as inscrições na frente da placa azul.
4. Vire a placa pelas bordas e leia também o verso.
5. Anote o código completo: por exemplo, uma inscrição semelhante a `JSN-SR04T` acompanhada de uma revisão. Isso é um exemplo de inscrição, não a confirmação do modelo comprado.
6. Procure os nomes ao lado dos quatro pinos de conexão. Copie exatamente o que aparece, inclusive se houver `RX`, `TX` ou outro nome.
7. Anote a ordem dos nomes e a orientação em que você está olhando a placa.
8. Não deduza o primeiro e o último pino pela posição mostrada em uma fotografia de outro fabricante.
9. Confira se os três sensores têm o mesmo código e revisão. Se forem diferentes, cada um precisa da sua conferência.
10. Etiquete cada conjunto: **sensor A-01**, **sensor A-02**, **sensor A-03**.
11. Se o cabo da sonda vier solto, encaixe-o somente no conector correspondente da sua placa, com a orientação correta e sem forçar. Não altere trimpots, pontes ou resistores de seleção de modo por tentativa.

#### O que as inscrições do seu AJ-SR04M significam

| Inscrição que você informou | Função no modo de pulso usado pelo projeto | Ligação de referência |
| --- | --- | --- |
| 5V | Alimentação do módulo | Fonte de 5 V verificada, conforme seção 10.2 |
| TRIG / RX | Pedido de medição no modo de pulso; recepção no modo serial | GPIO 5, se o nível de entrada da revisão for compatível |
| ECHO / TX | Resposta por pulso no modo de pulso; transmissão no modo serial | Divisor 1 kΩ / 2 kΩ e depois GPIO 18, na alimentação de 5 V |
| GND | Referência comum | GND do ESP32 e do divisor |

RX/TX são funções alternativas dos sinais, não instruções para ligar o sensor aos pinos RX0/TX0 do ESP32 neste firmware.

O [manual AJ-SR04M disponibilizado pela Mantech](https://mantech.co.za/Datasheets/Products/AJ-SR04M-200925A.pdf) descreve cinco modos selecionados por **R19**: o modo de pulso comum corresponde a R19 aberto, enquanto outros valores selecionam modos diferentes. O projeto atual precisa do modo comum TRIG/ECHO. Com a placa desligada, localize a marca R19 e confira se os terminais estão sem componente/ponte, de acordo com a documentação da sua revisão. Se não conseguir identificar, peça uma conferência antes de modificar ou energizar a ligação. **Não retire nem solde um componente por tentativa.**

O manual de referência indica uma zona cega de cerca de 20 cm. Isso reforça a orientação de começar com alvo a 35–50 cm e conferir a resposta real; não transforma a revisão ainda desconhecida em uma especificação verificada. Também não precisamos explorar o alcance máximo do sensor para esta bancada.

**Pare antes da ligação elétrica se não souber:** tensão de alimentação; nomes dos pinos; tensão de ECHO; modo de operação. O firmware deste projeto precisa de **TRIG/ECHO**. Uma versão em saída serial ou outro modo não passa a ser compatível apenas por ter quatro pinos. A aparência da sonda não resolve essa dúvida.

Você pode continuar as seções de computador, rede e instalação enquanto confirma essas informações.

### 2.4. Reconheça resistores, jumpers e cabos

1. Resistores são as pecinhas com duas pernas metálicas e faixas coloridas, ou com valor identificado na embalagem.
2. Separe três resistores de **1 kΩ** e três de **2 kΩ**, caso ECHO seja de 5 V e o divisor abaixo seja aplicável.
3. Em resistores comuns de quatro faixas, 1 kΩ pode aparecer como marrom–preto–vermelho–dourado; 2 kΩ como vermelho–preto–vermelho–dourado. A leitura muda em outros sistemas de faixas. Prefira a embalagem identificada ou medição com multímetro.
4. **2 kΩ e 2,2 kΩ não são o mesmo valor.** Não substitua o valor por semelhança da cor.
5. O resistor não tem lado positivo ou negativo: suas duas pernas podem ser invertidas sem mudar sua função.
6. Um jumper macho tem uma ponta metálica exposta. Um jumper fêmea tem uma abertura que recebe um pino.
7. Seus jumpers fotografados são macho × macho: servem para ligar dois furos de protoboard.
8. Se o ESP32 ocupar todos os furos acessíveis, você poderá precisar de jumpers macho × fêmea para ligar seus pinos à protoboard. Primeiro confira o encaixe; ter 40 fios não resolve a incompatibilidade dos terminais.
9. Separe um cabo USB que transmita dados para gravar os ESP32. Um cabo que apenas acende a placa pode ser exclusivamente de alimentação.
10. Planeje como alimentar **os três ESP32 ao mesmo tempo**, além de ligar a webcam. Um hub USB com alimentação própria pode ser necessário se faltarem portas ou energia; confira a capacidade do equipamento.

### 2.5. Lista antes de começar

| Item | Quantidade de referência | Conferido? |
| --- | --- | --- |
| ESP32 WROOM DevKit 30 pinos | 3, etiquetados | ______ |
| Sensor com sua placa e sonda | 3, identificados | ______ |
| Protoboard 830 pontos | 4 disponíveis | ______ |
| Jumper macho × macho | 40 disponíveis | ______ |
| Jumper macho × fêmea | Se o encaixe das placas exigir | ______ |
| Resistores 1 kΩ | 3, para o divisor aplicável | ______ |
| Resistores 2 kΩ | 3, para o divisor aplicável | ______ |
| USB de dados | Pelo menos um para gravar | ______ |
| Alimentação USB simultânea | Para os três nós | ______ |
| Webcam USB | 1 | ______ |
| Notebook Windows x64 | 1 | ______ |
| Rede Wi-Fi 2,4 GHz acessível | 1 | ______ |
| Celular com navegador | Pelo menos um para acompanhar ticket | ______ |
| Alvos, cartões, fita, suportes e régua | Para a bancada | ______ |
| Multímetro e pessoa que saiba usá-lo | Recomendados para conferir montagem/alimentação | ______ |

## 3. Entenda a protoboard antes de encaixar peças

### 3.1. Os furos não são todos separados

Coloque a protoboard com as letras `a b c d e` à esquerda do canal central e `f g h i j` à direita.

No miolo, em uma protoboard convencional:

```text
Linha 20:   a20—b20—c20—d20—e20    CANAL    f20—g20—h20—i20—j20
Linha 21:   a21—b21—c21—d21—e21    CANAL    f21—g21—h21—i21—j21
```

1. Os cinco furos `a20` a `e20` formam um grupo conectado internamente.
2. Os cinco furos `f20` a `j20` formam outro grupo conectado.
3. O canal central separa os dois grupos.
4. A linha 20 não é ligada à linha 21 apenas porque uma está ao lado da outra.
5. Nas laterais há barramentos de alimentação, normalmente acompanhados por linhas azul e vermelha.
6. Os barramentos laterais não são conectados automaticamente ao miolo, ao lado oposto ou uns aos outros.
7. Alguns modelos interrompem o barramento no meio. Confira continuidade antes de depender de seu comprimento inteiro.
8. A linha vermelha é só uma marca impressa: ela não fornece energia sozinha e não determina se você colocou 3,3 V ou 5 V ali.

**Erro que precisa ser evitado:** inserir VCC e GND em dois furos do mesmo grupo conectado cria um curto. Também não coloque as duas pernas de um resistor no mesmo grupo: isso desvia sua função.

### 3.2. Confira o encaixe das placas

1. Faça essa conferência sem cabo USB conectado.
2. Aproxime o ESP32 da protoboard, sem pressionar.
3. Confira se as duas fileiras de pinos ficarão em grupos separados e se sobrará ao menos um furo acessível por sinal necessário.
4. Não coloque pinos de funções diferentes em um mesmo grupo conectado.
5. Se o espaçamento não permitir encaixar com acesso aos sinais, não entorte as fileiras nem pressione a placa.
6. Nesse caso, use uma solução adequada de ligação, como jumpers fêmea nos pinos do ESP32 e macho na protoboard, com o ESP32 apoiado em base isolante.
7. Não apoie pinos expostos em metal nem deixe fios se soltarem sobre a placa.
8. Os quatro pinos da placa do sensor também precisam ficar em **quatro grupos independentes**. Enfiar quatro pinos em `a20`, `b20`, `c20`, `d20` une os quatro e está errado.
9. Se o formato permitir, uma fileira de pinos pode ocupar números de linhas consecutivos em uma mesma coluna, cada pino em seu grupo. A orientação depende do componente; confira antes de encaixar.
10. Não remova, corte ou desmonte protoboards para tentar encaixar o ESP32. A quarta protoboard pode servir de apoio ao ensaio; ela não elimina a necessidade de terminais adequados.

## 4. Prepare o computador e encontre os arquivos

### 4.1. Abra a pasta certa

1. Conecte o pendrive ao notebook.
2. Aperte **Windows + E**: segure a tecla com o símbolo do Windows e pressione E uma vez.
3. Clique em **Este Computador**.
4. Abra o pendrive.
5. Abra a pasta do projeto, que nesta máquina se chama `E:\sp-allinone`.
6. Em outro notebook, a letra pode mudar. Use a letra exibida pelo Explorador nesse notebook.
7. Confira se você vê `atalhos/INICIAR-PROTOTIPO.cmd`, `scripts/APRESENTAR-NO-NOTEBOOK.ps1`, `pacote/SMART-PARKING-PORTATIL.zip` e `pacote/SMART-PARKING-PORTATIL.zip.sha256`.
8. Confira também `scripts/PREPARAR-CAMERA.ps1`, `scripts/INICIAR-CAMERA.ps1`, `apresentacao/PLACAS-PROTOTIPO.html` e a pasta `sensors`.
9. Mantenha os arquivos da pasta juntos. Não mova só o botão de iniciar para a Área de Trabalho.
10. Não é necessário extrair manualmente o ZIP: o inicializador faz isso e confere sua integridade.
11. Se for trabalhar a partir do disco do notebook, copie **a pasta completa** para ele e aguarde terminar a cópia. Passe a usar essa cópia de forma consistente.

### 4.2. Mostre as extensões dos arquivos

1. No Explorador, procure **Exibir**.
2. No Windows 11, use **Exibir → Mostrar → Extensões de nomes de arquivos**.
3. No Windows 10, marque **Extensões de nomes de arquivos** na guia Exibir.
4. Isso permite distinguir `config.h` de `config.h.txt`, que não são o mesmo arquivo.
5. Não altere extensões de outros arquivos por tentativa.

### 4.3. Aprenda a abrir um terminal na pasta

1. Dentro da pasta do projeto, clique na barra que mostra o endereço da pasta, no alto do Explorador.
2. Digite `powershell` e pressione Enter.
3. A janela que abrir deve mostrar o caminho da pasta do projeto no início da linha de comando.
4. Se ela abrir em outro lugar, digite o comando abaixo, ajustando a letra/pasta se necessário:

```powershell
Set-Location -LiteralPath 'E:\sp-allinone'
```

5. Pressione Enter.
6. Quando este manual mostrar um bloco de comandos, copie apenas o conteúdo do bloco. Não copie a palavra `powershell` da identificação do bloco.
7. Execute um comando por vez e espere a resposta antes do próximo.
8. Se aparecer texto vermelho, leia a primeira mensagem de erro; não avance fingindo que funcionou.
9. Não cole senhas ou todo o arquivo de configuração em conversas ou capturas públicas.

## 5. Prepare a rede antes de programar os ESP32

### 5.1. Conecte os equipamentos à mesma rede

1. Escolha uma rede privada conhecida para a bancada, preferencialmente um roteador próprio.
2. Os ESP32 WROOM deste projeto precisam de Wi-Fi **2,4 GHz**.
3. No notebook, clique no ícone de rede e conecte-se à rede escolhida.
4. Anote o nome exato da rede e sua senha em um local privado.
5. Conecte o celular à mesma rede. Desative temporariamente seus dados móveis se eles estiverem desviando o acesso local.
6. Evite rede de visitantes, rede que abre página de autenticação e rede com isolamento entre dispositivos.
7. Um notebook em 5 GHz pode conversar com os ESP32 em 2,4 GHz quando o roteador une as redes; para simplificar o primeiro ensaio, prefira uma configuração em que você saiba que todos se alcançam.
8. Um hotspot de celular pode funcionar, mas nem todo aparelho permite comunicação entre os clientes. Não baseie a apresentação nele sem ensaio prévio.
9. Internet é necessária para baixar ferramentas, bibliotecas e modelos. Depois da preparação, o fluxo local não depende de um serviço de nuvem, mas continua dependendo de rede local e energia.

### 5.2. Descubra o IP do notebook

1. Abra o PowerShell conforme a seção 4.3.
2. Digite:

```powershell
ipconfig
```

3. Pressione Enter.
4. Procure o adaptador Wi-Fi realmente conectado à rede escolhida.
5. Copie seu **Endereço IPv4**. Exemplo: `192.168.0.25`.
6. Não copie o Gateway Padrão: normalmente ele é o endereço do roteador.
7. Não copie `127.0.0.1`, um IPv6 ou o endereço de um adaptador virtual sem relação com a bancada.
8. Anote: **IP do notebook = ____________________**.
9. Esse número entrará no firmware dos três ESP32 e nas URLs abertas no celular.
10. Se mudar de rede ou o roteador atribuir outro IP, será necessário ajustar o endereço usado pelos ESP32 e gravar de novo, ou configurar previamente uma reserva DHCP no roteador. Para o primeiro ensaio, mantenha a mesma rede.

### 5.3. Permita acesso na rede privada

1. Nas configurações do Windows, abra **Rede e Internet**.
2. Abra as propriedades da conexão que você está usando.
3. Se for sua rede de bancada confiável, selecione o perfil **Privado**.
4. Não torne privada uma rede pública desconhecida para seguir o tutorial.
5. Na primeira execução, se o Windows perguntar sobre acesso de rede ao Node deste projeto, permita na rede privada.
6. Se depois o notebook abrir o site, mas ESP32/celular não alcançarem o servidor, confira o firewall.
7. Para criar a regra específica abaixo, clique em Iniciar, procure **Windows PowerShell**, clique com o botão direito e escolha **Executar como administrador**.
8. Aceite a solicitação do próprio Windows se você tiver autorização administrativa nesse notebook.
9. Cole uma vez:

```powershell
New-NetFirewallRule -DisplayName 'Smart Parking bancada' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 1883,3000,3001 -Profile Private -RemoteAddress LocalSubnet
```

10. Pressione Enter e espere a criação da regra.
11. Feche essa janela administrativa e volte ao PowerShell normal do projeto.
12. Não desligue o firewall inteiro. A regra é limitada às três portas, à rede privada e à sub-rede local.

## 6. Inicie o software antes de ligar os sensores

### 6.1. Use o inicializador físico

1. Na pasta do projeto, dê dois cliques em **`atalhos/INICIAR-PROTOTIPO.cmd`**.
2. Se houver uma solicitação de segurança do Windows, confira que o arquivo é o do seu próprio projeto antes de prosseguir.
3. Aguarde a conferência do ZIP e a primeira extração. Não feche a janela no meio.
4. Aguarde as mensagens de início dos serviços.
5. O navegador deve abrir o painel em `http://localhost:3001`.
6. Se não abrir sozinho, abra Edge/Chrome, clique na barra de endereço, digite essa URL e pressione Enter.
7. Abra uma segunda aba com `http://localhost:3001/hardware`.
8. Confira que aparece o modo **hardware**, confirmação de **10 s** e vacância de **120 s**.
9. Confira que existem somente as vagas físicas **A-01, A-02 e A-03**.
10. Neste momento, os sensores ainda devem aparecer aguardando/indisponíveis. Isso é esperado sem mensagens reais.

O ZIP já inclui o runtime Node e os componentes web preparados. **Para este caminho portátil, não precisa instalar Node, executar npm nem instalar um servidor de banco.** A câmera e a ferramenta de gravação do ESP32 têm preparações próprias nas próximas seções.

`atalhos/APRESENTAR-NO-NOTEBOOK.cmd` inicia o ambiente separado de simulação. Não o use como substituto silencioso do inicializador físico: ele não comprova integração com as peças e usa outro banco. Se houver serviços de outro modo já abertos nas mesmas portas, encerre-os conforme a seção 18 antes de mudar de modo.

### 6.2. Encontre as credenciais geradas

1. Aperte **Windows + R**.
2. Cole:

```text
%LOCALAPPDATA%\SmartParkingPrototipo
```

3. Pressione Enter. O Explorador abrirá a pasta de dados no notebook.
4. Localize `config.json`.
5. Clique com o botão direito, escolha **Abrir com → Bloco de Notas**.
6. Localize os valores de `MQTT_USERNAME`, `MQTT_PASSWORD` e `HARDWARE_API_KEY`.
7. Guarde essa janela: usuário e senha MQTT serão copiados para o firmware; a chave será usada pelo leitor e pelo backup.
8. Ao copiar um valor JSON, copie seu conteúdo, sem a vírgula no final da linha. No arquivo C/C++ do firmware, o valor ficará entre as aspas já existentes.
9. Não apague nem regenere esse arquivo depois de programar as placas: isso trocaria as credenciais que elas conhecem.
10. Não mande a senha em um grupo de apresentação. Os colegas precisam entender o funcionamento, não receber suas credenciais privadas.

### 6.3. Confira a API sem criar um ticket

1. Abra uma nova aba do navegador.
2. Digite `http://localhost:3000/api/hardware`.
3. Deve aparecer uma resposta de dados em formato JSON, com informações do modo e dos sensores.
4. Ver JSON nessa URL é normal; a interface bonita está na porta 3001.
5. Se aparecer “não é possível acessar”, confira se o inicializador terminou sem erro.
6. **Ainda não retire tickets.** Primeiro os sensores precisam estar recebendo leituras válidas e as vagas precisam estar disponíveis.

## 7. Instale a ferramenta que grava o ESP32

Esta parte é feita uma vez no notebook de programação. O Arduino IDE envia o firmware para a placa; depois de gravado, o ESP32 não precisa que o IDE permaneça aberto.

### 7.1. Instale o Arduino IDE

1. Com internet, abra a [página oficial de software Arduino](https://www.arduino.cc/en/software).
2. Escolha o **Arduino IDE para Windows de 64 bits**.
3. Aguarde o download completo.
4. Abra o instalador baixado.
5. Siga as telas, aceitando a licença e escolhendo a instalação adequada ao seu usuário.
6. Se o instalador oficial pedir permissão para componentes necessários, confira a origem e aceite.
7. Conclua e abra o Arduino IDE.

Os nomes e a posição dos menus podem variar com idioma/versão. A [orientação oficial de instalação](https://support.arduino.cc/hc/en-us/articles/360019833020-Download-and-install-Arduino-IDE) serve de referência se a tela for diferente.

### 7.2. Adicione o suporte oficial ao ESP32

1. No IDE, abra **File/Arquivo → Preferences/Preferências**.
2. Encontre **Additional Boards Manager URLs / URLs adicionais para gerenciadores de placas**.
3. Adicione este endereço, sem apagar outros que já estejam sendo usados:

```text
https://espressif.github.io/arduino-esp32/package_esp32_index.json
```

4. Confirme em OK.
5. Abra o **Boards Manager / Gerenciador de Placas**.
6. Pesquise `esp32`.
7. Instale o pacote **esp32 por Espressif Systems**.
8. Espere o término e reinicie o IDE se necessário.

Referência: [instalação oficial Arduino-ESP32](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html).

### 7.3. Instale a biblioteca MQTT

1. Abra **Library Manager / Gerenciador de Bibliotecas** no IDE.
2. Pesquise `PubSubClient`.
3. Confira o autor **Nick O'Leary** e instale.
4. Não escolha uma biblioteca apenas porque seu nome também contém MQTT.
5. A biblioteca WiFi usada no firmware já acompanha o suporte ESP32.

Referência da biblioteca: [PubSubClient](https://github.com/knolleary/pubsubclient).

## 8. Prepare a configuração da primeira placa

### 8.1. Crie o arquivo correto

1. No Explorador, entre na pasta do projeto.
2. Abra `sensors`.
3. Abra `esp32`.
4. Abra `smart_parking`.
5. Confira que existe `smart_parking.ino` e `config.example.h`.
6. Se ainda não existe `config.h`, selecione `config.example.h`, aperte **Ctrl+C** e depois **Ctrl+V**.
7. Renomeie a cópia para **`config.h`**.
8. Confira com as extensões visíveis: o nome não pode ser `config.h.txt` nem `config.example - Copia.h`.
9. Abra `config.h` com o Bloco de Notas ou editor de código.
10. O conteúdo terá definições como estas; substitua os textos de exemplo pelos seus dados:

```cpp
#pragma once
#define SP_WIFI_SSID "NOME_EXATO_DA_SUA_REDE_2G4"
#define SP_WIFI_PASSWORD "SENHA_DA_SUA_REDE"
#define SP_MQTT_HOST "192.168.0.25"
#define SP_MQTT_PORT 1883
#define SP_MQTT_USER "USUARIO_COPIADO_DO_CONFIG_JSON"
#define SP_MQTT_PASSWORD "SENHA_MQTT_COPIADA_DO_CONFIG_JSON"
#define SP_SECTOR "A"
#define SP_SPOT "A-01"
#define SP_THRESHOLD_CM 60.0f
```

11. Em `SP_MQTT_HOST`, use o IPv4 real do notebook, encontrado na seção 5.2. `192.168.0.25` acima é só exemplo.
12. Não coloque `http://`, `:1883`, barras ou espaços nesse campo.
13. Em `SP_MQTT_USER` e `SP_MQTT_PASSWORD`, copie os valores gerados em `config.json`. A senha MQTT não é a senha do Wi-Fi.
14. Mantenha as aspas dos campos de texto. Não coloque aspas ao redor de `1883` ou `60.0f`.
15. Se o nome/senha do Wi-Fi tiver aspas ou barra invertida, eles precisam de escape em C/C++; peça ajuda para representar o valor, sem publicar a senha. Não remova caracteres da senha real para tentar compilar.
16. Mantenha `SP_SECTOR` como `A` e `SP_SPOT` como `A-01` nesta primeira gravação.
17. Salve com **Ctrl+S**.

**Não altere GPIOs neste roteiro.** O firmware físico individual usa GPIO 5 para TRIG e GPIO 18 para ECHO. Há arquivos antigos de outras configurações no projeto; o arquivo a usar aqui é `sensors/esp32/smart_parking/smart_parking.ino`.

### 8.2. Abra o firmware no IDE

1. Dê dois cliques em `smart_parking.ino`.
2. Se o Windows não souber abri-lo, no Arduino IDE use **Arquivo → Abrir** e selecione esse arquivo.
3. Confirme que o sketch aberto se chama `smart_parking`.
4. Confira que `config.h` está na mesma pasta do `.ino`.
5. Não crie um sketch vazio e cole somente parte do firmware.

## 9. Grave e identifique o primeiro ESP32, ainda sem sensor

### 9.1. Descubra a porta USB

1. Deixe sensores e fios externos desconectados da placa.
2. Pegue apenas o ESP32 etiquetado **A-01**.
3. Conecte-o ao notebook com um cabo USB de dados.
4. No IDE, abra a seleção de porta ou **Ferramentas → Porta**.
5. Procure uma porta como `COM5`, `COM7` ou outro número.
6. Para conferir qual porta pertence à placa, observe a lista, desconecte o USB, veja qual desaparece e reconecte para confirmar. Faça isso antes de iniciar upload.
7. Se não aparecer, teste outro cabo de dados e outra porta USB.
8. Se ainda não aparecer, clique com o botão direito em Iniciar e abra **Gerenciador de Dispositivos**.
9. Observe **Portas (COM e LPT)** e dispositivos com aviso amarelo.
10. Se faltar driver, identifique o conversor USB real antes de instalar. Existem placas com CP210x, CH34x e outros; não instale um pacote aleatório de drivers.
11. Para CP210x, use a [página oficial Silicon Labs](https://www.silabs.com/developers/usb-to-uart-bridge-vcp-drivers). Para outro chip, use o fabricante correspondente após identificá-lo.
12. Anote a porta encontrada: **A-01 = COM______**. Ela pode mudar em outro notebook ou conector.

### 9.2. Selecione a placa e envie o programa

1. Em **Ferramentas → Placa**, selecione o perfil correspondente ao seu ESP32 WROOM.
2. Para DevKit compatível, pode existir **DOIT ESP32 DEVKIT V1**; o perfil genérico **ESP32 Dev Module** é uma alternativa para módulos ESP32 clássicos compatíveis. Não selecione ESP32-C3, S3 ou Arduino Uno para a placa WROOM-32 fotografada.
3. Se tiver dúvida sobre o perfil, confira a identificação da placa antes de mudar outras opções.
4. Selecione a porta COM da A-01.
5. Para uma primeira gravação conservadora, use velocidade de upload **115200**, se o menu permitir. Não altere arbitrariamente tamanho de flash, frequência e partições.
6. Clique no botão de **verificar/compilar**, normalmente um símbolo de visto.
7. Aguarde o fim. Compilar não grava a placa; apenas verifica se o programa pode ser construído.
8. Se reclamar de `PubSubClient.h`, volte à instalação da biblioteca.
9. Se reclamar de aspas ou de uma linha de configuração, confira o texto editado em `config.h`.
10. Quando compilar sem erro, clique em **Upload/Carregar**, normalmente uma seta para a direita.
11. Aguarde. Não tire o USB durante a gravação.
12. Se ficar em `Connecting...` e falhar, feche o Monitor Serial; tente novamente segurando **BOOT** durante a tentativa de conexão e solte quando a gravação começar. Confira também cabo, porta e placa selecionada.
13. Espere a mensagem final de sucesso do IDE. A redação exata varia com a ferramenta.
14. Se necessário, pressione **EN** uma vez após concluir, para reiniciar o programa.
15. Desconecte o USB antes de passar à montagem elétrica.

O firmware gravado permanece no ESP32 quando você o desliga. Não precisa repetir a gravação a cada uso, apenas quando mudar configuração/programa.

## 10. Monte um único conjunto elétrico

**Condição para esta seção:** sensor identificado, alimentação e modo TRIG/ECHO confirmados. O circuito abaixo é para uma saída **ECHO de 5 V**, adaptada à entrada de 3,3 V do ESP32. Se o seu sensor exigir outro tratamento, não execute essa ligação por semelhança.

### 10.1. Compreenda as cinco ligações

| Origem | Destino | Observação |
| --- | --- | --- |
| Alimentação positiva apropriada ao sensor | VCC do sensor | Para sensor especificado em 5 V, usar 5 V verificados; não assumir que 3V3 serve |
| GND do ESP32 | GND do sensor e parte inferior do divisor | Referência comum no mesmo conjunto |
| GPIO 5 / D5 do ESP32 | TRIG do sensor | Confirmar que a entrada do sensor aceita o nível de 3,3 V deste sinal |
| ECHO do sensor | Resistor de 1 kΩ | Nunca direto no GPIO se ECHO for 5 V |
| Junção dos resistores | GPIO 18 / D18 do ESP32 | Ponto de sinal reduzido |

```text
ECHO do sensor ── resistor 1 kΩ ──●──── GPIO 18 do ESP32
                                │
                           resistor 2 kΩ
                                │
GND do sensor ───────────────────●──── GND do ESP32

GPIO 5 do ESP32 ────────────────────── TRIG do sensor
5 V verificados, se exigidos ────────── VCC do sensor
```

O ponto do meio é uma ligação física entre três elementos: resistor de 1 kΩ, resistor de 2 kΩ e fio para GPIO 18. Com entrada de 5 V e resistores nominais, a divisão é `5 × 2/(1+2)`, aproximadamente 3,33 V. Inverter os valores muda o sinal. Não use esse divisor na alimentação VCC; ele é para o sinal ECHO.

### 10.2. Confira de onde vêm os 5 V

1. Deixe o sensor e a ligação de ECHO ainda desconectados.
2. Identifique no seu DevKit se existe pino **5V/VIN** que fornece os 5 V do USB na condição de uso pretendida.
3. A inscrição VIN, sozinha, não garante que toda placa forneça ali a mesma tensão vinda do USB. Confira a documentação da placa e, se necessário, peça a uma pessoa experiente para medir entre esse pino e GND com multímetro em tensão contínua.
4. A pessoa deve usar o borne de medição de tensão do multímetro, não o de corrente; colocar um amperímetro entre alimentação e GND provoca curto.
5. Confirmados tensão, capacidade e referência, desligue novamente o USB antes de montar.
6. Se essa saída não estiver disponível/apropriada, a alimentação do sensor precisará de uma solução externa regulada adequada e GND comum, revisada para não realimentar o DevKit.
7. Não improvise unindo fontes diferentes. Neste primeiro roteiro, a opção preferida é um conjunto alimentado pelo USB com a saída para o sensor efetivamente verificada.
8. Nunca ligue uma tensão maior no pino 3V3. Não conecte energia de tomada diretamente a qualquer pino.

### 10.3. Faça o divisor na protoboard

O exemplo abaixo usa uma **área vazia** de uma protoboard. Ele não define onde os pinos do ESP32 estão encaixados. Se essas linhas já estiverem ocupadas pela placa ou por outro circuito, escolha uma área livre equivalente e anote a mudança.

1. Tire o USB e qualquer outra alimentação do conjunto.
2. Separe o resistor de 1 kΩ e o de 2 kΩ.
3. Escolha os grupos `a20–e20`, `a25–e25` e `a30–e30`. Eles devem estar livres e separados.
4. Insira uma perna do resistor **1 kΩ** em `a20` e a outra em `a25`.
5. Insira uma perna do resistor **2 kΩ** em `c25` e a outra em `a30`.
6. Observe: as pernas em `a25` e `c25` estão conectadas pela linha 25. Esse é o ponto do meio.
7. Ligue **ECHO do sensor** ao grupo da linha 20, por exemplo em `e20`.
8. Ligue **GPIO 18 do ESP32** ao grupo da linha 25, por exemplo em `e25`.
9. Ligue **GND do ESP32** ao grupo da linha 30, por exemplo em `e30`.
10. Ligue **GND do sensor** ao mesmo grupo da linha 30, por exemplo em `c30`.
11. Confira que as pernas dos resistores não encostam uma na outra fora dos furos e que nenhum fio vai acidentalmente a uma linha vizinha.
12. Não conecte o ECHO também ao GPIO por um segundo fio: isso anularia a proteção.

```text
Grupo da linha 20: ECHO + primeira perna do resistor de 1 kΩ
Grupo da linha 25: outra perna de 1 kΩ + primeira perna de 2 kΩ + GPIO 18
Grupo da linha 30: outra perna de 2 kΩ + GND do sensor + GND do ESP32
```

### 10.4. Complete TRIG e alimentação

1. Ainda sem energia, ligue o pino identificado **D5/GPIO 5** do ESP32 ao **TRIG** do sensor.
2. Se usar uma linha intermediária na protoboard, confira que está livre e isolada dos grupos do divisor.
3. Ligue a alimentação apropriada e já verificada ao **VCC** do sensor.
4. Use, por convenção, vermelho para alimentação e preto para GND, se houver essas cores. A cor ajuda a organizar; não garante que o destino está certo.
5. Confira que VCC não está no mesmo grupo conectado de GND.
6. Confira que TRIG não está unido a ECHO.
7. Confira o divisor contra o desenho, ligação por ligação.
8. Confira que você usou GPIO 18, não GPIO 19 ou outro pino próximo.
9. Confira se os contatos estão firmes, sem pino parcialmente encaixado nem peça encostando em metal.
10. Peça a uma segunda pessoa para revisar a montagem antes de energizar pela primeira vez.
11. Conecte somente o USB do primeiro conjunto após essa conferência.
12. Se houver aquecimento anormal, cheiro ou comportamento elétrico suspeito, desligue imediatamente. Não “teste mais um pouco”.

Não monte os três de uma vez antes de validar o primeiro. Isso evita repetir a mesma ligação errada três vezes.

## 11. Faça o primeiro sensor medir de verdade

### 11.1. Organize uma geometria que o sensor consiga enxergar

1. Marque na mesa o espaço A-01.
2. Prenda a sonda em um suporte firme, sem deixá-la rolar.
3. Aponte-a para uma superfície plana que sirva de fundo.
4. Use a régua para conhecer a distância real entre a frente da sonda e o fundo.
5. Uma configuração inicial de ensaio é fundo a **80–100 cm**, alvo móvel a **35–50 cm** e limiar de **60 cm**.
6. Esses números só servem se estiverem dentro da faixa útil da revisão confirmada. Não são uma calibração já validada das suas peças.
7. Não coloque o carrinho a 2 cm da sonda: sensores com sonda separada podem ter uma zona próxima em que não medem corretamente.
8. Se o carrinho for pequeno demais para refletir o som, prenda nele um alvo plano maior, por exemplo uma pequena placa rígida de papelão, inicialmente voltada para a sonda.
9. Mude a dimensão e a orientação do alvo com base nas leituras reais. Não existe tamanho garantido sem ensaio.
10. Evite tecido macio como alvo principal, superfícies muito inclinadas e pessoas passando entre a sonda e o fundo.
11. A vaga vazia deve deixar o sensor enxergar o fundo. “Não recebeu eco” é falha, não ausência confiável.

### 11.2. Observe o diagnóstico

1. Deixe o servidor iniciado e o ESP32 A-01 energizado.
2. Abra `http://localhost:3001/hardware`.
3. Aguarde até cerca de 30 segundos para conexão/publicação inicial, verificando se as mensagens continuam chegando depois.
4. Procure A-01 com **Leitura disponível**, distância coerente e horário recente.
5. No início, sem alvo móvel, a distância deve corresponder aproximadamente ao fundo e ficar acima do limiar.
6. Na tabela de mensagens, procure `esp32-A-01` e o conteúdo `status: vacant`, com `valid: true`.
7. A-02 e A-03 ainda podem estar indisponíveis; elas não foram montadas.
8. Se não chegar mensagem, confira servidor, Wi-Fi, IP do notebook, porta 1883 e credenciais MQTT.
9. Se chegar `error` ou `Sem eco válido`, a comunicação funcionou; investigue alimentação, conexão e geometria do sensor.

### 11.3. Use o Monitor Serial, se precisar

1. Com o ESP32 conectado ao USB do notebook, abra o IDE.
2. Selecione a porta COM correta.
3. Abra **Monitor Serial**.
4. Escolha **115200 baud**.
5. O firmware imprime as mensagens quando consegue publicá-las. Um exemplo de início de linha é `parking/A/A-01`, seguido do JSON.
6. Não espere mensagens como “Wi-Fi conectado”: o firmware atual não imprime todas as etapas de conexão.
7. Monitor vazio pode significar porta incorreta, conexão MQTT indisponível ou outro problema; sozinho, não prova placa defeituosa.
8. Feche o Monitor Serial antes de tentar outro upload para evitar disputa pela porta.

### 11.4. Confira presença e ausência

1. Sem retirar nenhum fio, coloque o alvo móvel na posição prevista para ocupado.
2. Confira se a distância recebida fica abaixo de 60 cm, mantendo o limiar padrão.
3. O firmware exige cinco leituras locais consistentes, em amostras de aproximadamente 200 ms; a mudança não acontece no instante em que sua mão entra.
4. No painel, a vaga deve entrar em **confirmação**.
5. Mantenha o alvo imóvel por mais de 10 segundos após a mensagem de presença chegar ao servidor.
6. A vaga deve ficar ocupada. Como este é um ensaio sem ticket, não espere nome/placa inventados.
7. Retire o alvo móvel para que o fundo volte a ser medido.
8. A vaga deve entrar em vacância/espera de liberação.
9. Mantenha o sensor recebendo eco válido do fundo e espere os **120 segundos completos** a partir da ausência recebida pelo servidor.
10. A vaga deve voltar a estar livre e disponível.
11. Se houver erro de leitura ou desconexão, a contagem pode ser suspensa. Não desligue o sensor para “fazer passar” o tempo.
12. Repita até obter uma separação estável entre fundo e alvo.

Se precisar alterar o limiar, edite `SP_THRESHOLD_CM` em `config.h`, salve, grave novamente e repita o ensaio. Escolha o valor entre as distâncias medidas de vazio e ocupado, deixando margem para variações. O código não faz calibração automática da vaga na inicialização.

Registre:

| Vaga | Distância de vazio | Distância de ocupado | Limiar gravado | Leitura estável? |
| --- | --- | --- | --- | --- |
| A-01 | ______ cm | ______ cm | ______ cm | ______ |
| A-02 | ______ cm | ______ cm | ______ cm | ______ |
| A-03 | ______ cm | ______ cm | ______ cm | ______ |

## 12. Prepare A-02 e A-03 sem duplicar identificadores

1. Desligue a alimentação da placa antes de montar ou alterar seus fios.
2. Depois que A-01 estiver validada, pegue o ESP32 etiquetado A-02.
3. Em `config.h`, mude somente o identificador para `#define SP_SPOT "A-02"`, preservando os demais dados corretos.
4. Salve o arquivo.
5. Conecte A-02 ao notebook com cabo de dados.
6. Selecione sua porta COM no IDE e confira a placa selecionada.
7. Grave o firmware e espere o sucesso.
8. Desconecte o USB.
9. Monte seu sensor e seu divisor próprios seguindo a seção 10. Não reaproveite um único divisor entre três entradas.
10. Etiquete o conjunto completo A-02.
11. Ligue e faça o ensaio da seção 11 para essa vaga.
12. Confira que as mensagens aparecem como **esp32-A-02**, sem substituir a telemetria da A-01.
13. Repita o processo para A-03, alterando `SP_SPOT` para `A-03` antes da gravação.
14. Anote qual conjunto físico corresponde a cada vaga.
15. Se quiser guardar as três configurações, salve cópias privadas identificadas fora da distribuição pública. O arquivo usado no upload continua sendo `config.h` na pasta do sketch.
16. Não deixe dois ESP32 ativos com o mesmo `SP_SPOT`. O identificador MQTT também é derivado dele; duplicá-lo pode fazer as placas derrubarem a conexão uma da outra.
17. Ligue os três conjuntos simultaneamente pelas alimentações verificadas.
18. Deixe os três alvos móveis fora do caminho, com os fundos visíveis.
19. Aguarde qualquer vacância pendente terminar.
20. Confira A-01, A-02 e A-03 com leituras válidas e recentes.
21. Faça o teste de alvo em uma vaga e observe se a distância das outras continua coerente.
22. Repita nas três. Se houver interferência, ajuste direção, separação e barreiras físicas da bancada e reavalie.
23. O firmware atual não coordena os três sensores em turnos de medição; a montagem precisa evitar interferência real. Estabilidade individual não comprova estabilidade conjunta.

**Ponto de aprovação:** três nós identificados corretamente, três leituras estáveis, três vagas livres e disponíveis. Só então avance ao roteiro de tickets.

## 13. Prepare a webcam e o leitor de placas

### 13.1. Confira a câmera no Windows

1. Conecte a webcam ao notebook.
2. Abra o aplicativo **Câmera** do Windows para ver se ela fornece imagem.
3. Se o notebook tiver câmera interna, use a troca de câmera do aplicativo para identificar a USB.
4. Confira enquadramento, foco e luz.
5. Feche o aplicativo Câmera depois do teste. Feche também outros aplicativos que estejam usando a webcam.
6. Se houver bloqueio, nas configurações de privacidade do Windows procure **Câmera** e permita o acesso necessário, inclusive a aplicativos da área de trabalho.

### 13.2. Instale um Python compatível

O script de preparação procura Python **3.11** quando não é informado outro executável. Ter Python 3.14 ou outra versão não garante que `py -3.11` exista. Não desinstale suas outras versões por tentativa.

1. No PowerShell, execute:

```powershell
py -3.11 --version
```

2. Se aparecer `Python 3.11.x`, avance à seção 13.3.
3. Se não existir essa versão ou o comando não for encontrado, abra a [página oficial de downloads Python](https://www.python.org/downloads/windows/).
4. Use o **Python install manager** oficial para Windows, quando disponível para o seu sistema, e siga sua instalação.
5. Feche o terminal antigo e abra um novo para que o Windows reconheça os comandos instalados.
6. Com o gerenciador instalado, peça o runtime da série 3.11:

```powershell
pymanager install 3.11
```

7. Aguarde o download e a instalação.
8. Confira novamente `py -3.11 --version`.
9. Se houver conflito com um launcher antigo, confira explicitamente pelo gerenciador:

```powershell
pymanager exec -V:3.11 --version
```

10. Se o gerenciador não oferecer um runtime apropriado ou não puder ser instalado nesse Windows, pare nessa etapa e peça ajuda com a mensagem exibida. Não baixe Python de um site de terceiros nem suponha que a versão mais nova seja compatível com todas as bibliotecas do leitor.
11. Para usar um Python compatível instalado em outro local, o preparador aceita `-PythonExe` com o caminho completo do executável. Não é necessário editar o script.

Referência dos comandos do gerenciador: [Python no Windows — documentação oficial](https://docs.python.org/3/using/windows.html). O gerenciador permite selecionar versões; o ambiente virtual do projeto mantém suas dependências separadas.

### 13.3. Instale as bibliotecas e baixe os modelos

1. Volte a abrir o PowerShell dentro da pasta do projeto.
2. Mantenha o notebook ligado à energia e conectado à internet.
3. Execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1
```

4. Aguarde. PyTorch e os modelos de OCR podem ser downloads grandes; esta etapa não tem o mesmo tempo de abertura do site.
5. Não feche o terminal enquanto os comandos estiverem instalando.
6. O script cria um ambiente próprio, instala as bibliotecas e prepara o modelo do EasyOCR. Ele utiliza CPU; não exige placa de vídeo dedicada.
7. Procure as mensagens **Modelos locais de OCR preparados** e **Preparação concluída**.
8. Se ocorrer erro de rede, espaço ou dependência, corrija a causa e execute o preparador novamente. Não avance apenas porque algumas linhas anteriores diziam “installed”.
9. Se apenas `pymanager` reconhecer a versão, descubra seu executável com:

```powershell
pymanager exec -V:3.11 -c "import sys; print(sys.executable)"
```

10. Copie o caminho exibido e passe-o ao preparador. Exemplo de formato, substituindo pelo caminho real:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1 -PythonExe 'C:\CAMINHO_REAL\python.exe'
```

11. O ambiente será criado em `%LOCALAPPDATA%\SmartParkingPrototipo\python`. Não precisa ativá-lo manualmente: os scripts usam seu executável diretamente.
12. Essa preparação deve ser feita no notebook que executará a webcam. Ela não viaja integralmente dentro do ZIP portátil do site.
13. Se um ambiente já existente tiver sido criado com um Python incompatível, o preparador o reutilizará; não tente corrigir apagando pastas sem diagnóstico. Guarde a mensagem de erro para ajustar apenas esse ambiente.

### 13.4. Imprima e posicione os cartões

1. Abra `apresentacao/PLACAS-PROTOTIPO.html` no navegador.
2. Aperte **Ctrl+P**.
3. Selecione a impressora.
4. Use escala **100%** quando possível; confira a prévia e evite que uma configuração de ajuste reduza demais os cartões.
5. Imprima os identificadores **ABC1D23**, **DEF2G34** e **GHI3J45**.
6. Recorte sem remover caracteres.
7. Prenda cada cartão em uma base firme, de frente para a webcam.
8. A placa pode ser maior que o carrinho: o objetivo é testar uma identificação fictícia legível, não reproduzir a escala real de um automóvel.
9. Para o teste adicional de fila, prepare também um cartão **JKL4M56**. Você pode digitá-lo em um documento, com letras pretas grandes e fundo branco, e imprimir. Esse quarto cartão não está entre os três cartões originais do HTML.
10. Não use reflexos, plástico brilhante ou caracteres cobertos por fita.
11. O alvo que reflete ultrassom pode ficar em outra orientação; não é obrigatório que o cartão da câmera também seja o melhor alvo do sensor.

### 13.5. Fixe a câmera na A-02

1. Escolha um ponto em que ela veja claramente o cartão do veículo colocado na A-02.
2. Prenda a webcam para que não mude de posição quando alguém mexer na mesa.
3. Deixe a luz uniforme, sem contraluz forte.
4. Guarde fora do enquadramento todos os outros cartões. O leitor procura texto na imagem; um cartão abandonado ao fundo pode gerar uma identificação indevida.
5. Não posicione o cartão do titular da reserva dentro da imagem enquanto outro veículo está na vaga.
6. Deixe o servidor iniciado.
7. No PowerShell da pasta do projeto, execute:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local 'A-02' -Camera 0
```

8. Deve abrir a imagem da câmera e continuar aparecendo atividade no terminal.
9. Se a imagem for a câmera interna, encerre o leitor com **Esc** na janela de imagem, ou **Ctrl+C** no terminal, e espere o encerramento.
10. Execute novamente trocando apenas o índice:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local 'A-02' -Camera 1
```

11. Se necessário, faça a mesma tentativa com `-Camera 2`, sempre encerrando o anterior antes.
12. Anote o índice que corresponde à sua webcam: **Camera = ______**.
13. Abra `/hardware` e confira o ponto A-02 como **leitor comunicando**.
14. Esse estado comprova comunicação do leitor, não que ele já reconheceu uma placa corretamente.

### 13.6. Valide o OCR antes do ensaio de realocação

1. Ainda sem emitir novos tickets, apresente só **ABC1D23** na posição em que ficará na A-02.
2. Mantenha o cartão parado por alguns segundos.
3. Observe o terminal: procure a placa reconhecida associada a **A-02** e a resposta do servidor.
4. O leitor exige confirmações de leitura; não espere resposta garantida em um único quadro.
5. Se ler errado, ajuste tamanho do cartão, foco, iluminação, distância e enquadramento. Não avance afirmando que a placa foi lida corretamente se a mensagem mostra outra coisa.
6. Teste também DEF2G34 e, se usar o teste de fila, JKL4M56, um de cada vez.
7. Não coloque um alvo de presença durante esse teste inicial. A placa, sozinha, não deve criar ocupação.
8. Retire todos os cartões da imagem depois da validação.
9. Espere **mais de 30 segundos**, pois o servidor pode aproveitar uma identificação recente quando receber presença.
10. Confirme que as três vagas estão livres e disponíveis antes de emitir os tickets do roteiro seguinte.

Não mova a câmera para a entrada e de volta para a vaga durante o roteiro. O parâmetro `-Local 'A-02'` informa ao sistema onde aquela câmera está observando; ele não acompanha sua movimentação física. Nesta configuração, cadastre a entrada pela tela.

## 14. Abra as telas para acompanhar o fluxo

### 14.1. No notebook

1. Abra uma aba `http://localhost:3001`: painel das vagas.
2. Abra outra `http://localhost:3001/cancela`: entrada/cadastro de placa.
3. Abra outra `http://localhost:3001/hardware`: sensores, câmera, histórico e backup.
4. Use **Ctrl+Tab** para alternar entre as abas, se preferir.
5. Deixe o terminal da câmera aberto. Minimizar não encerra o processo; fechar encerra.

### 14.2. No celular

1. Confirme que está no mesmo Wi-Fi do notebook.
2. Abra Chrome, Safari ou outro navegador.
3. Digite `http://IP_DO_NOTEBOOK:3001/app`, substituindo o texto pelo IPv4 real. Exemplo: `http://192.168.0.25:3001/app`.
4. Não digite `localhost` no celular: isso apontaria para o próprio celular.
5. Não use `https://` neste servidor local configurado com HTTP.
6. Se abrir a tela para informar o código do ticket, o caminho básico funcionou.
7. Você preencherá o código real depois de retirar o ticket no notebook.
8. Se o celular não abrir, tente no próprio notebook `http://IP_DO_NOTEBOOK:3001/app`. Se funcionar ali e não no celular, investigue rede, isolamento e firewall.
9. Se a tela abrir mas os dados não vierem, confira também o acesso do celular a `http://IP_DO_NOTEBOOK:3000/api/hardware`.

## 15. Teste principal: entrada, ocupação diferente e realocação

**Não pule a preparação.** O roteiro abaixo considera três vagas livres/disponíveis e nenhum ticket de ensaio ainda reservando essas vagas. Fechar o navegador não apaga reservas. Se já houver dados anteriores, conclua os ciclos conforme a seção 17 antes de tentar reproduzir os resultados da tabela.

### 15.1. Organize as pessoas e o estado inicial

1. Uma pessoa opera a entrada no notebook.
2. Uma pessoa move carrinhos/alvos e apresenta o cartão correto à câmera.
3. Uma pessoa acompanha o ticket do motorista que será realocado.
4. Se estiver sozinho, faça essas ações na mesma ordem, sem pressa.
5. Deixe os três alvos móveis fora das vagas, com os fundos produzindo eco válido.
6. Confira em `/hardware` três leituras disponíveis e recentes.
7. Confira no painel três vagas livres/disponíveis.
8. Confira a câmera A-02 em comunicação, sem cartões extras no enquadramento.
9. Anote o horário para encontrar os eventos depois.

### 15.2. Cadastre o primeiro veículo

1. Na aba `/cancela`, clique no campo **Placa do veículo**.
2. Digite **ABC1D23**.
3. Clique em **RETIRAR TICKET**.
4. Aguarde o voucher aparecer.
5. Anote o código completo: **ticket ABC = ____________________**.
6. A vaga esperada, no estado inicial acima, é **A-01**.
7. No painel, A-01 deve aparecer reservada. Não coloque ainda o carrinho nessa vaga.
8. Você pode abrir o aplicativo desse ticket pelo link do voucher no próprio notebook.
9. No celular, abra `/app`, digite o código anotado e toque em **Acompanhar**.
10. Confira que o celular mostra a placa ABC1D23 e a vaga A-01.

O sistema escolhe a vaga disponível de menor ordem. Se der outra vaga, investigue por que A-01 não estava disponível: reserva anterior, ocupação, vacância pendente ou sensor indisponível. O código do ticket usa a data/contador reais; não copie um código de exemplo do manual.

### 15.3. Cadastre o segundo veículo

1. Volte ao campo da placa na entrada.
2. Apague ABC1D23 e digite **DEF2G34**.
3. Clique em **RETIRAR TICKET**.
4. Anote: **ticket DEF = ____________________**.
5. A vaga esperada agora é **A-02**.
6. Abra o aplicativo desse segundo ticket em outro celular, outra aba ou outro navegador.
7. Confirme DEF2G34 → A-02.
8. Mantenha o ticket DEF visível: esse é o motorista que perderá a reserva inicial no próximo passo.
9. A-03 deve continuar livre e disponível.

### 15.4. Faça ABC ocupar a A-02, reservada para DEF

1. Pegue o carrinho/alvo identificado como **ABC1D23**.
2. Coloque-o fisicamente diante do sensor da **A-02**, na distância que você validou como ocupado.
3. Garanta que a webcam da A-02 veja **ABC1D23**, sem o cartão DEF2G34 no fundo.
4. Não digite uma mensagem MQTT e não clique em simulação: o sensor real deve iniciar a mudança.
5. Observe `/hardware`: A-02 deve receber presença válida e a leitura de placa deve chegar ao local A-02.
6. Observe o painel entrar em confirmação.
7. Deixe o objeto parado. Espere a confirmação de 10 segundos do servidor após a presença filtrada, além do tempo de leitura/OCR necessário.
8. Confira que ABC foi identificado como ocupante de A-02.
9. Confira o aplicativo de ABC: a vaga vigente deve ser A-02.
10. Confira o aplicativo de DEF: ele deve receber uma nova vaga, **A-01**, se ela continua disponível e saudável.
11. Observe o histórico do ticket DEF e o histórico operacional. A realocação deve estar registrada.
12. Não use só a cor da vaga como prova de identificação. Confirme placa, ticket e nova atribuição.

| Momento | ABC1D23 | DEF2G34 | A-03 |
| --- | --- | --- | --- |
| Após as duas entradas | Reserva A-01 | Reserva A-02 | Livre/disponível |
| ABC identificado e confirmado na A-02 | Ocupa A-02 | Realocado para A-01 | Livre/disponível |

Se o sensor confirmar presença antes da identificação, o sistema pode associá-la inicialmente ao titular da reserva. A chegada posterior de uma placa reconhecida permite reavaliar. Portanto, uma presença sem OCR correto não comprova que o sistema distinguiu ABC de DEF.

### 15.5. Leve DEF à nova vaga

1. Coloque o alvo de DEF na A-01 sem mexer no alvo ABC da A-02.
2. Espere a presença filtrada e a confirmação do servidor.
3. Confira A-01 ocupada e o aplicativo DEF como estacionado.
4. Nesta bancada, A-01 não tem câmera. A presença é real, mas a associação usa o ticket que ficou reservado ali.
5. Explique esse limite se alguém perguntar como foi lida a placa de DEF na A-01: ela não foi lida ali nesta montagem de ponto único.

### 15.6. Faça a saída e espere a liberação

1. Retire o carrinho/alvo de ABC da A-02.
2. Tire também seu cartão da imagem. Deixe o sensor enxergar o fundo validado.
3. Espere a mensagem de ausência chegar ao servidor.
4. Confira o ticket ABC com saída registrada e A-02 em vacância/cooldown.
5. Cronometre **120 segundos** com leituras válidas contínuas.
6. Não coloque outro alvo no meio dessa contagem.
7. Confira A-02 livre e disponível ao término.
8. Repita a retirada de DEF da A-01 e aguarde a liberação correspondente.
9. Confira A-03 ainda livre. Ao final, as três vagas devem estar disponíveis.

Neste protótipo, a saída do ticket é inferida pela ausência na vaga; não há um sensor de passagem na saída do estacionamento comprovando que o veículo cruzou uma cancela física.

## 16. Testes complementares para cobrir as regras

Faça cada teste até terminar e recuperar seu estado inicial. Não misture dois cenários sem registrar quais tickets e vagas ficaram ativos.

### 16.1. Estacionamento normal na vaga reservada

1. Com as três vagas disponíveis, retire um ticket para ABC1D23 e confira A-01.
2. Coloque seu alvo somente na A-01.
3. Espere a confirmação e confira o ticket estacionado na própria vaga.
4. Não deve haver realocação apenas porque o titular usou sua reserva.
5. Retire o alvo, espere a ausência e os 120 segundos de vacância.
6. Confira a liberação antes do próximo teste.

### 16.2. Entrada repetida da mesma placa

1. Retire um ticket para ABC1D23, sem estacionar ainda.
2. Anote o código e a vaga.
3. Solicite entrada novamente com a mesma placa ainda ativa.
4. Confira que recebe o mesmo ticket ativo, preservando a reserva, em vez de consumir outra vaga.
5. Para encerrar esse ensaio, faça ABC estacionar na vaga reservada, espere confirmar e depois retire o alvo e espere a liberação.

### 16.3. Presença breve que não vira ocupação confirmada

1. Comece com A-02 livre e disponível e sem cartão na imagem há mais de 30 segundos.
2. Coloque um alvo válido diante do sensor A-02.
3. Espere o painel mostrar **confirmando**. Isso comprova que a presença passou pelo filtro local e chegou ao servidor.
4. Retire o alvo antes de completar os 10 segundos de confirmação do servidor.
5. Deixe o fundo produzir ausência válida.
6. Confira que não termina em ocupação confirmada e que o histórico permite identificar a reversão/falso positivo.
7. Se estiver testando uma vaga previamente reservada, a reserva anterior deve ser preservada quando aplicável; não espere que todo teste breve apague o ticket.
8. Um movimento tão rápido que o ESP32 nem publica presença testa apenas o filtro local. Nesse caso, não espere um evento de falso positivo no servidor.

### 16.4. Nenhuma vaga disponível para nova entrada

1. Comece com três vagas disponíveis.
2. Solicite ABC1D23, DEF2G34 e GHI3J45, uma de cada vez.
3. Anote os três tickets e suas reservas A-01, A-02 e A-03.
4. Tente uma nova entrada para **JKL4M56**.
5. A interface deve informar que não há vaga disponível. Não deve surgir um quarto ticket com vaga inventada.
6. Essa nova entrada não entra automaticamente na fila de realocação. A fila é para tickets que perderam uma reserva sem alternativa.
7. Você pode continuar diretamente com o teste de fila abaixo, preservando as três reservas desse estado.

### 16.5. Fila FIFO quando não há alternativa de realocação

**Estado necessário:** ABC reserva A-01; DEF reserva A-02; GHI reserva A-03; o veículo JKL4M56 não tem ticket ativo. A câmera continua fixa na A-02.

1. Deixe ABC e GHI sem alvos em suas vagas neste começo. As reservas já impedem oferecer A-01 e A-03 a outra pessoa.
2. Pegue um alvo/carrinho e use nele o cartão **JKL4M56**.
3. Coloque esse alvo na A-02.
4. Faça a câmera ler exatamente JKL4M56 no local A-02.
5. Espere a presença e a confirmação.
6. Confira A-02 ocupada por um veículo identificado sem ticket ativo.
7. Confira o ticket DEF como **aguardando vaga**, pois perdeu a reserva e nenhuma outra está disponível.
8. Não crie ticket de JKL para “corrigir” o ensaio: ele representa justamente um ocupante sem vínculo de entrada nesse cenário.
9. Para abrir uma alternativa de maneira normal, coloque ABC na sua reserva A-01 e espere confirmar a ocupação.
10. Retire ABC de A-01 e aguarde os 120 segundos com leituras válidas.
11. Quando A-01 puder ser reofertada, confira DEF saindo da espera e recebendo A-01.
12. Se houver mais de um ticket na fila, a prioridade é a ordem de entrada nela; com este roteiro de três vagas você demonstra uma pessoa aguardando e sendo atendida, não mede sozinho uma disputa entre vários enfileirados.
13. Leve DEF à A-01, confirme e faça sua saída para encerrar esse ticket.
14. Leve GHI à A-03, confirme e faça sua saída para encerrar o ticket que ainda estava reservado.
15. Retire JKL da A-02. A vaga deve cumprir a vacância antes de voltar a ser oferecida, mesmo sem ticket próprio de JKL.
16. Espere todas as contagens terminarem e confira as três vagas disponíveis.

### 16.6. Placa sem presença não ocupa vaga

1. Com A-02 vazia e com eco válido do fundo, apresente um cartão à câmera.
2. Confira que o OCR pode registrar a placa.
3. Confira que isso não substitui a presença do sensor e não ocupa fisicamente a vaga por conta própria.
4. Retire o cartão e espere mais de 30 segundos antes de outro cenário que dependa de identidade.

### 16.7. Sensor fica indisponível e volta

1. Comece com os três sensores comunicando e nenhuma manipulação de fios em andamento.
2. Anote o estado da A-03.
3. Retire **a alimentação USB do conjunto A-03 inteiro**. Não tire um fio de ECHO ou GND com o circuito energizado.
4. Espere a detecção de indisponibilidade; o limite por ausência de leitura recente é de 45 segundos, e a indicação pode ocorrer antes se houver aviso de desconexão.
5. Confira A-03 indisponível para novas reservas.
6. Uma ausência de comunicação não deve virar “vaga vazia disponível”.
7. Se ela tinha uma reserva, confira que o vínculo não foi apagado apenas pela falha.
8. Reconecte o USB do conjunto já conferido.
9. Aguarde leitura válida ao vivo e confira a recuperação do diagnóstico.
10. Se havia confirmação/vacância em andamento, espere sua retomada conservadora; não espere que tempo sem informação seja contado como prova física.

### 16.8. Leitor de câmera para e volta

1. Na janela de imagem, pressione Esc para encerrar o leitor.
2. Aguarde o diagnóstico refletir o encerramento/ausência de comunicação.
3. Confira que os sensores ainda transmitem presença.
4. Não interprete essa presença como reconhecimento de uma placa nova.
5. Inicie de novo o comando da seção 13.5 com o índice correto.
6. Confira comunicação e faça uma leitura real antes de retomar um teste de identificação.

### 16.9. Persistência após reinício do servidor

1. Faça esse teste com calma, fora da demonstração ao vivo.
2. Comece com vagas disponíveis e retire um ticket para ABC1D23.
3. Anote código, placa, vaga e horário.
4. Crie um backup conforme a seção 17.
5. Encerre os processos do projeto conforme a seção 18. Fechar apenas o navegador não é reiniciar o servidor.
6. Inicie novamente `atalhos/INICIAR-PROTOTIPO.cmd`.
7. Reabra o aplicativo com o mesmo código.
8. Confira que ticket e reserva foram recuperados.
9. Confira que os sensores voltam a fornecer mensagens ao vivo. O estado salvo não deve ser usado para declarar saúde atual sem nova leitura.
10. Conclua a reserva: estacione ABC, confirme, retire e aguarde a liberação.

## 17. Entenda os dados, faça backup e prepare a repetição

### 17.1. Onde as informações ficam

1. Aperte Windows+R.
2. Abra `%LOCALAPPDATA%\SmartParkingPrototipo`.
3. O banco físico é `smartparking-hardware.db`.
4. Ele fica no disco do notebook, não dentro do pendrive. Levar apenas o pendrive a outro computador não leva automaticamente o histórico salvo nesse notebook.
5. Arquivos auxiliares como `-wal` e `-shm` podem aparecer durante o uso. Não apague nenhum deles com o servidor aberto.
6. O SQLite é acessado pelo backend via `better-sqlite3`. Você não precisa instalar MySQL, PostgreSQL ou um aplicativo para abrir o banco no fluxo normal.
7. As tabelas guardam vagas, tickets, fila, recuperação, eventos e as últimas 10.000 mensagens aceitas de hardware.

### 17.2. Faça uma cópia consistente

1. Com o servidor ativo, abra `http://localhost:3001/hardware`.
2. Vá até **Banco de dados e backup**.
3. Abra o `config.json` local com o Bloco de Notas.
4. Copie o valor de **HARDWARE_API_KEY**.
5. Cole no campo **Chave de integração**. Não cole a senha MQTT nesse campo.
6. Clique em **Criar backup consistente**.
7. Aguarde a confirmação e o caminho do arquivo salvo.
8. Abra a pasta `%LOCALAPPDATA%\SmartParkingPrototipo\backups`.
9. Confira o arquivo com a data/hora do backup.
10. Copie esse backup para uma pasta identificada no pendrive ou outro local de guarda.
11. Não substitua esse procedimento por copiar apenas o `.db` aberto: informações recentes podem estar nos arquivos auxiliares.
12. A restauração não tem um botão automático neste roteiro. Preserve o banco anterior e faça uma restauração assistida com o servidor encerrado se isso se tornar necessário.

### 17.3. Como deixar o ensaio pronto para repetir

1. Consulte os tickets anotados e o estado das vagas.
2. Para uma reserva que nunca estacionou, leve seu alvo à vaga correta, espere a confirmação e faça a retirada normal.
3. Para um ticket já estacionado, retire o alvo e espere a liberação da vaga.
4. Para ocupação sem ticket, retire o alvo e espere também a vacância.
5. Se existir fila, acompanhe o atendimento quando uma vaga ficar disponível e conclua os tickets restantes.
6. Mantenha os três sensores ligados, saudáveis e medindo os fundos.
7. Aguarde até as três vagas aparecerem livres e disponíveis.
8. Tire todos os cartões da imagem e espere mais de 30 segundos para não carregar identificação recente para o próximo teste.
9. Confira a câmera e a rede antes de começar novamente.

Não existe neste modo físico um botão autorizado de “zerar tudo” para substituir esse fluxo. Fechar abas ou reiniciar o sistema também não apaga o banco nem cancela reservas. Não delete o banco para encobrir um teste incompleto.

## 18. Encerre ou reinicie sem confundir janelas com serviços

### 18.1. Encerre a câmera

1. Clique na janela que mostra a imagem.
2. Pressione Esc e aguarde o fechamento.
3. Se ela não responder, clique no terminal correspondente e pressione Ctrl+C.
4. Aguarde o retorno à linha de comando.
5. Feche o terminal depois de encerrar o leitor.

### 18.2. Encontre os processos do pacote

O inicializador executa o servidor e o site em segundo plano. Fechar a janela do inicializador ou o navegador não garante que os dois pararam.

1. Termine os ensaios pendentes e faça backup antes de encerrar para manutenção.
2. Aperte Windows+R e abra `%LOCALAPPDATA%\SPDemo`.
3. Procure a pasta de versão com **`-hardware`** no nome que corresponde ao pacote em uso. Uma extração anterior incompleta pode fazer o inicializador acrescentar outro sufixo; confira também o caminho informado nos logs/serviços em uso.
4. A primeira parte do nome deriva do começo do hash em `pacote/SMART-PARKING-PORTATIL.zip.sha256`. Havendo várias versões, não escolha uma pasta apenas por parecer recente.
5. Dentro dessa pasta de versão, abra `logs`.
6. Abra `frontend.pid` no Bloco de Notas e anote o número.
7. Abra `backend.pid` e anote o outro número.
8. Esses números são identificadores de processo, não portas e não números de ticket.

### 18.3. Confira e encerre somente os processos certos

1. Pressione **Ctrl+Shift+Esc** para abrir o Gerenciador de Tarefas.
2. Abra **Mais detalhes**, se aparecer essa opção, e depois **Detalhes**.
3. Localize o PID anotado para o frontend.
4. Ele deve corresponder a `node.exe`. Clique com o botão direito e use **Abrir local do arquivo**, se disponível.
5. Confira que o executável está em `...\SPDemo\PASTA_DA_VERSAO-hardware\runtime\node.exe`, exatamente na versão identificada acima.
6. Se o PID não existir, o processo já parou; não escolha outro Node por aproximação.
7. Se o PID pertencer a outro programa/caminho, não o encerre. Um PID antigo pode ter sido reutilizado pelo Windows.
8. Confirmado o executável, use **Finalizar tarefa / Finalizar árvore de processos** para o frontend do projeto.
9. Repita a mesma conferência para o backend antes de encerrá-lo.
10. A finalização de processo é abrupta; não faça durante uma operação importante nem durante criação de backup. O sistema foi preparado para recuperar o estado persistido ao iniciar novamente.
11. Não use “encerrar todos os node.exe”, pois outros programas podem usar Node.
12. Para reiniciar, execute novamente `atalhos/INICIAR-PROTOTIPO.cmd` e aguarde os serviços.
13. Abra `/hardware` e espere mensagens atuais dos três sensores. Confira a câmera, iniciando-a novamente se você a encerrou.

### 18.4. Guarde a bancada

1. Depois de concluir os testes, pare a câmera e encerre os serviços do projeto.
2. Retire a alimentação USB dos três conjuntos.
3. Só depois mexa nos jumpers ou desmonte componentes.
4. Guarde cada conjunto com sua etiqueta para não trocar o ESP32 entre vagas sem perceber.
5. Não puxe o fio da sonda com força nem pressione seus componentes na embalagem.
6. Use a remoção segura do pendrive após fechar os arquivos abertos nele.

## 19. Problemas comuns e o que conferir primeiro

| O que você observa | O que conferir, nesta ordem |
| --- | --- |
| ZIP incompleto/diferente | Cópia completa e correspondente do ZIP e `.sha256`; não edite o hash para mascarar corrupção |
| Porta 3000/3001/1883 ocupada | Instância antiga ou outro serviço; identificar antes de encerrar; não iniciar vários pacotes em paralelo |
| Site abre com 36 vagas | Modo separado de simulação ou serviço antigo; encerre corretamente e use o inicializador físico |
| Nenhum ESP32 envia | Servidor ativo, IP real, rede 2,4 GHz, alcance entre clientes, firewall e credenciais MQTT |
| Só uma vaga fica alternando dispositivo | Identificadores SP_SPOT duplicados, client IDs repetidos ou etiquetas trocadas |
| USB acende, mas não aparece COM | Cabo de dados, outra porta e identificação do conversor/driver |
| Upload falha em Connecting | Porta/perfil corretos, Monitor Serial fechado, cabo adequado e sequência BOOT quando necessária |
| Serial mostra caracteres estranhos | Velocidade 115200 e porta correspondente à placa |
| Serial fica vazio | Firmware imprime publicações bem-sucedidas; conferir COM, Wi-Fi e MQTT antes de condenar a placa |
| Recebe error / sem eco | Alimentação, pinagem confirmada, modo TRIG/ECHO, divisor, GND comum, faixa útil e alvo |
| Vazio aparece ocupado | Distância do fundo menor que limiar, pessoa/objeto no feixe, alvo inadequado ou interferência |
| Ocupado aparece vazio | Alvo fora do feixe, pequeno/inclinado demais, distância maior que limiar ou retorno do fundo |
| Funciona sozinho, falha com três | Interferência acústica, alimentação USB insuficiente, montagem ou IDs duplicados |
| Sensor para após alguns segundos | Energia, Wi-Fi, IP/credenciais, contatos e conflito de identificador; conferir horário da última mensagem |
| Vaga não é oferecida mesmo sem objeto | Sensor indisponível, reserva anterior ou vacância pendente; ausência física não equivale a disponibilidade lógica |
| Nova entrada diz sem vaga | Confira todas as reservas e a saúde dos sensores; a tela não distingue todos os motivos pelo mesmo aviso |
| Celular não abre | Mesmo Wi-Fi, IP correto, HTTP, portas, perfil privado/firewall e isolamento do roteador |
| Câmera errada | Índice 0/1/2; encerrar leitor anterior antes de trocar |
| Não abre imagem da câmera | Privacidade do Windows, outro aplicativo usando a webcam e preparação OpenCV com interface gráfica |
| Leitor comunica mas não identifica | Cartão legível, enquadramento, foco, luz, tamanho e confirmação de OCR; comunicação não mede acurácia |
| OCR associa outra placa | Retire cartões extras, confira localização A-02 e cache de identificação recente de 30 s |
| Presença confirma o titular errado | Sem identidade correta, a presença usa vínculo da reserva; conferir OCR/local e esperar reavaliação |
| DEF não vai à A-01 no roteiro | A-01 não estava disponível, ABC não tinha a reserva esperada ou OCR não reconheceu o ocupante correto |
| Vaga demora a liberar | São 120 s reais no modo físico; falhas pausam a contagem e presença altera o estado |
| Reiniciar não limpa os tickets | Persistência é o comportamento esperado; concluir os ciclos em vez de apagar dados |
| Preparador da câmera falha | Python selecionado, rede, espaço livre e primeira mensagem de erro; não pressupor que outra versão é compatível |
| Tela funciona mas perde atualizações | Backend/Socket.IO acessível pela porta 3000, rede e recarregamento/reconexão do navegador |

Ao pedir ajuda, informe: etapa deste manual, ação feita, resultado esperado, resultado obtido, mensagem exata de erro e qual vaga/componente está envolvido. Não envie senhas. Se houve alteração elétrica, desligue antes de revisar.

## 20. Sequência curta para os próximos dias, depois de tudo validado

Esta lista é para repetição. Ela não substitui a instalação e a montagem detalhadas anteriores.

1. Confira etiquetas e montagem com alimentação desligada.
2. Ligue notebook e rede da bancada.
3. Confira o IPv4 e se continua igual ao gravado nos ESP32.
4. Execute `atalhos/INICIAR-PROTOTIPO.cmd`.
5. Ligue os três conjuntos já conferidos.
6. Confira leituras disponíveis e fundos válidos.
7. Espere qualquer vacância pendente e conclua reservas anteriores se houver.
8. Ligue a webcam e inicie o leitor no índice correto, com local A-02.
9. Confira uma leitura real do cartão; tire-o e espere mais de 30 s antes do cenário seguinte.
10. Abra painel, entrada, diagnóstico e aplicativo no celular.
11. Siga a seção 15 sem mudar a ordem das reservas.
12. Mostre a alteração no aplicativo de DEF e o evento no histórico.
13. Faça a saída, espere os 120 s e mostre a disponibilidade recuperada.
14. Crie backup, conclua os tickets e encerre conforme a seção 18.

## 21. Folha de verificação do ensaio físico

Preencha depois de observar, não antes. Os testes de software que já existem no repositório não substituem esse registro da bancada.

| Verificação | Resultado observado | Data / responsável |
| --- | --- | --- |
| Modelo, revisão, alimentação e modo de cada sensor identificados | ______ | ______ |
| Alimentação e divisor de cada conjunto revisados | ______ | ______ |
| Três firmwares gravados com IDs diferentes | ______ | ______ |
| Vazio e ocupado estáveis individualmente | ______ | ______ |
| Três sensores estáveis em funcionamento conjunto | ______ | ______ |
| Câmera lê os cartões necessários na A-02 | ______ | ______ |
| Celular alcança interface e servidor | ______ | ______ |
| Entrada emite ticket e reserva esperada | ______ | ______ |
| Titular estaciona normalmente | ______ | ______ |
| Ocupante diferente identificado realoca o titular | ______ | ______ |
| Aplicativo recebe a nova vaga | ______ | ______ |
| Saída registra mudança e liberação após vacância | ______ | ______ |
| Sem alternativa, ticket aguarda e depois recebe vaga | ______ | ______ |
| Falha de sensor não libera vaga por engano | ______ | ______ |
| Reinício recupera ticket/reserva e exige leitura atual | ______ | ______ |
| Backup consistente criado e copiado | ______ | ______ |

**Próxima ação com o AJ-SR04M já identificado:** com tudo desligado, confira se os três módulos são iguais, procure a revisão e a configuração de R19 descrita na seção 2.3 e revise a alimentação do DevKit. A ligação está organizada pelos nomes 5V/TRIG/ECHO/GND; sua posição física precisa corresponder às inscrições da sua própria placa.
