# Configuracao central e arquivos do Arduino

## Atualizacao automatica por atalho

Abra **INICIAR.cmd > A**, ou `atalhos\ABRIR-CONFIG-AUTOMATICA.cmd`, depois de conectar o notebook a rede usada na bancada. Esse e o modo automatico; o procedimento manual continua disponivel abaixo.

**A opcao A prepara os arquivos; a opcao 1 inicia o servidor.** Antes de testar o ESP32, escolha **1 - Iniciar prototipo fisico** e mantenha os servicos ativos no notebook. Um programa gravado com sucesso pode mostrar MQTT `codigo=-2` quando nao consegue abrir a conexao TCP com o broker. Confira servidor iniciado, IP e porta. Os avisos de ausencia de eco pertencem ao sensor e nao comprovam falha no upload.

O atalho identifica o Wi-Fi conectado e seu IPv4, tenta recuperar a senha daquele perfil salvo no Windows e atualiza o config.json. Se nao conseguir recuperar a senha de uma rede nova, pede que voce a digite sem aparecer na tela. As credenciais MQTT, HARDWARE_API_KEY e OPERATOR_KEY continuam iguais. O atalho nao troca a rede do Windows e nao muda o firewall.

Depois, atualiza o config.h do sketch principal e prepara os conjuntos de A-01, A-02 e A-03 em `%LOCALAPPDATA%\SmartParkingPrototipo\firmware`. O .ino principal usa macros de configuracao e e copiado para esses conjuntos, sem escrever o nome da rede ou a senha diretamente nele. Os arquivos existentes recebem backup antes da substituicao. O config.h principal mantem seu SP_SPOT atual quando ele e A-01, A-02 ou A-03.

Por fim, abre o JSON no Bloco de Notas para conferencia. Abrir o JSON diretamente pelo Explorador apenas mostra o arquivo; para atualizar primeiro, use o atalho ou a opcao A. Feche ou recarregue abas antigas do JSON/Arduino para evitar salvar dados antigos sobre a nova configuracao.

**A gravacao da placa continua necessaria:** abra o .ino da pasta correspondente a cada vaga, selecione placa/porta e clique em Upload no Arduino IDE. O atalho prepara os arquivos, mas nao altera a memoria de um ESP32 ja gravado. Nao faz upload automatico, pois cada placa precisa receber o identificador da vaga correta.

Na faculdade, use uma rede de 2,4 GHz compativel com os ESP32 e que permita comunicacao entre dispositivos. Redes com login em pagina, autenticacao empresarial ou isolamento podem exigir outra rede, como um hotspot de bancada. A senha de acesso empresarial nao e necessariamente uma senha pessoal WPA compativel com o firmware atual.

Os arquivos preparados contem senhas. Eles permanecem locais e nao devem ser adicionados ao ZIP de distribuicao.

O arquivo `%LOCALAPPDATA%\SmartParkingPrototipo\config.json` contem as credenciais e os enderecos usados na bancada. Em 10/12/2026, o IPv4 detectado neste notebook foi **192.168.0.4**, com MQTT na porta **1883**.

| Campo no config.json | Uso no config.h do Arduino |
| --- | --- |
| WIFI_SSID | SP_WIFI_SSID: nome exato da rede de 2,4 GHz |
| WIFI_PASSWORD | SP_WIFI_PASSWORD: senha da rede |
| MQTT_HOST | SP_MQTT_HOST: IPv4 do notebook, sem http e sem porta |
| MQTT_PORT | SP_MQTT_PORT: 1883 na bancada atual |
| MQTT_USERNAME | SP_MQTT_USER |
| MQTT_PASSWORD | SP_MQTT_PASSWORD |
| SECTOR | SP_SECTOR: A |
| SPOTS | Identificadores permitidos: escolha A-01, A-02 ou A-03 em SP_SPOT |
| THRESHOLD_CM | SP_THRESHOLD_CM: limiar de presenca, atualmente 60 cm |
| API_URL | Endereco da API na rede, porta 3000 |
| SITE_URL | Endereco do site na rede, porta 3001; motorista usa o QR individual |

HARDWARE_API_KEY autentica os leitores de camera. OPERATOR_KEY autentica a operacao local. Esses dois campos nao sao a senha do MQTT e nao devem ser colocados no firmware do sensor.

## Copiar manualmente e gravar as placas

1. Confira WIFI_SSID e WIFI_PASSWORD no config.json. A atualizacao inicial recupera esses valores do config.h privado da A-01, preservando-os nas proximas execucoes. Se trocar de rede, atualize esses dois campos manualmente. A senha da faculdade deve ser preenchida no seu computador.
2. Salve o JSON e feche o Bloco de Notas antes de atualizar, para evitar sobrescrever os novos dados com uma aba antiga.
3. Abra `atalhos\ATUALIZAR-CONFIGURACAO.cmd`. Ele detecta o IPv4 atual do notebook e atualiza somente o config.json. Nao modifica config.h nem smart_parking.ino, e nao exibe senhas no terminal. O arquivo JSON nao executa codigo ao ser aberto no Bloco de Notas: esse atalho ou o inicializador atualizam seus valores.
4. Reabra o config.json e copie os valores da tabela para o config.h que acompanha seu sketch no Arduino IDE. Em cada placa, escolha um SP_SPOT diferente. Use SP_SECTOR A e o limiar THRESHOLD_CM (60.0f no C++ para 60 cm).
5. Selecione **DOIT ESP32 DEVKIT V1** e a porta COM da placa conectada. Clique em **Upload**. Grave uma placa por vez.
6. Abra o Monitor Serial em **115200 baud** e confira Wi-Fi, MQTT e sensor. O firmware deve continuar usando as macros SP_WIFI_SSID, SP_WIFI_PASSWORD, SP_MQTT_HOST e SP_MQTT_PORT, sem substituir por valores fixos no .ino.

Exemplo dos dois valores de rede atuais:

```cpp
#define SP_MQTT_HOST "192.168.0.4"
#define SP_MQTT_PORT 1883
```

O config.json fica no perfil do Windows e contem senhas; nao e adicionado ao ZIP do projeto. Recebe backup antes da atualizacao. Nenhum arquivo do Arduino e alterado e nenhuma placa e gravada por esse atalho.

Ao iniciar o prototipo fisico, o inicializador atualiza host e enderecos no config.json. Se o roteador mudar o IP do notebook, atualize o JSON pelo atalho, copie os novos valores manualmente para config.h e grave novamente os ESP32. Alterar somente o config.json no computador nao altera uma placa ja gravada.

Mudar MQTT_PORT no JSON serve de referencia para sua copia manual; o servidor deve ser iniciado com a mesma porta usando o parametro `-PortaMqtt` de APRESENTAR-NO-NOTEBOOK.ps1. O inicializador registra no JSON as portas que esta usando. Na bancada atual, mantenha 1883.

## Levar da residencia para a faculdade

1. Conecte notebook e ESP32 a uma rede de 2,4 GHz que permita comunicacao entre dispositivos. Redes com pagina de login ou isolamento entre clientes podem impedir a conexao dos ESP32 e do celular.
2. No notebook, inicie o prototipo fisico para registrar o novo IPv4 no JSON. Se o servidor ja estiver aberto, execute o atalho ATUALIZAR-CONFIGURACAO.
3. Abra o config.json e atualize WIFI_SSID e WIFI_PASSWORD para a rede da faculdade. MQTT_USERNAME e MQTT_PASSWORD sao as credenciais do servidor local e continuam iguais.
4. Copie Wi-Fi, novo MQTT_HOST, porta e credenciais para config.h e grave cada placa. Mantenha o .ino usando SP_WIFI_SSID, SP_WIFI_PASSWORD, SP_MQTT_HOST e SP_MQTT_PORT; nao escreva a rede da residencia diretamente nele.
5. Confira os dispositivos no painel pelo notebook em localhost:3001. Emita um novo QR usando o endereco da rede da faculdade.

O firmware atual utiliza configuracao de compilacao em config.h. Trocar de Wi-Fi sem nova gravacao exigiria outro mecanismo de configuracao no ESP32; esse recurso nao faz parte desta alteracao de JSON e copia manual.
