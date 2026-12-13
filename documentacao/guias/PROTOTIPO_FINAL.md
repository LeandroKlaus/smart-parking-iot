# Smart Parking — preparação do protótipo para a banca

Versão de 8 de dezembro de 2026. A operação física usa três vagas e uma webcam. O modo de simulação, com 36 vagas, tem banco e comandos separados.

## Montagem recomendada com o material disponível

Não é necessário construir uma maquete elaborada. Marque A-01, A-02 e A-03 com fita em uma mesa. Fixe cada sonda em um suporte, alinhada ao alvo da sua vaga. Deixe a webcam **fixa na A-02**, de frente para o cartão com a placa. O operador cadastra as placas na tela de entrada; a câmera identifica o ocupante da A-02. Os três sensores fornecem presença real. Essa configuração permite demonstrar a realocação com uma única câmera, sem atribuir identificação automática às outras vagas.

Use os cartões de [PLACAS-PROTOTIPO.html](../../apresentacao/PLACAS-PROTOTIPO.html), impressos em preto e branco, presos aos carrinhos. Eles contêm identificadores fictícios compatíveis com o formato aceito pelo leitor, não reproduções de documentos veiculares. Uma placa maior que o carrinho é aceitável para uma bancada didática. Apoie os cartões em pé, com luz uniforme, sem brilho e com a frente voltada à câmera.

**Carrinhos pequenos podem não refletir o ultrassom adequadamente.** Acrescente um alvo plano maior preso ao carrinho e teste antes de definir sua dimensão. O alvo para o sensor e o cartão visível à câmera podem precisar de orientações diferentes. Para a família JSN-SR04T, a distância mínima depende da revisão; o manual usado no artigo indica 25 cm para a versão descrita. Não usar miniatura a poucos centímetros da sonda.

Uma montagem inicial para ensaio é ter um anteparo fixo ao fundo, por exemplo a 80–100 cm, e o alvo móvel a 35–50 cm, com limiar inicial de 60 cm. São distâncias de partida, **não calibração comprovada dos sensores adquiridos**. A vaga vazia também precisa produzir um eco válido: sem eco, o firmware informa falha e o software não oferece a vaga. Posicione as três sondas para evitar que recebam ecos umas das outras; ensaie primeiro individualmente e depois juntas.

## Conferência das peças

| Material | Quantidade | Verificação necessária |
| --- | --- | --- |
| ESP32 WROOM DevKit, 30 pinos | 3 | Etiquetar A-01, A-02 e A-03; conferir conector USB |
| Sensor ultrassônico com sonda separada | 3 | Confirmar modelo/revisão, alimentação, pinagem e modo TRIG/ECHO |
| Protoboard 830 pontos | 4 disponíveis | Conferir se o ESP32 deixa furos acessíveis; não forçar a placa |
| Jumper macho × macho | 40 disponíveis | Conferir contato e continuidade |
| Jumper macho × fêmea | Se necessário | Útil se o ESP32 cobrir os furos da protoboard; conferir encaixe antes de comprar |
| Resistores 1 kΩ e 2 kΩ | 3 de cada, se ECHO for 5 V | Um divisor por ESP32; aquisição ainda não confirmada |
| Cabo USB de dados / alimentação | Conforme os três ESP32 | Um cabo de dados programa uma placa por vez; três placas precisam ser alimentadas simultaneamente |
| Webcam USB | 1 | Entrada de imagem do notebook; ponto recomendado A-02 |
| Notebook | 1 | Servidor, SQLite, interfaces e leitor Python |
| Rede Wi-Fi 2,4 GHz | 1 | Notebook, ESP32 e celular na mesma rede, sem isolamento entre clientes |
| Carrinhos, cartões, fita e suportes | Para a bancada | Alvos e placas legíveis; não são atuadores do sistema |

Se o notebook não tiver portas USB suficientes para webcam e alimentação das três placas, prever um hub USB alimentado ou fontes USB adequadas para os ESP32. Não é necessário manter as placas ligadas ao computador por dados depois de programadas; elas usam Wi-Fi.

Não conectar ECHO de 5 V diretamente ao GPIO. Confirmada essa interface, a ligação nominal é: ECHO → resistor 1 kΩ → junção com GPIO 18 → resistor 2 kΩ → GND. Sensor e ESP32 compartilham GND; TRIG usa GPIO 5. A alimentação do sensor segue sua documentação. Fazer a montagem sem energia e conferir as conexões antes de alimentar. Não há motor de cancela, impressora física ou câmera ligada ao ESP32 nesta configuração.

## Iniciar o servidor e as telas

1. Execute **INICIAR-PROTOTIPO.cmd** na raiz do pendrive. O pacote inclui Node para Windows x64. As telas usam o navegador; o leitor de câmera precisa do Python preparado separadamente.
2. Abra `http://localhost:3001/hardware`. Antes de conectar os ESP32, as três vagas devem constar sem leitura e indisponíveis.
3. O inicializador cria `%LOCALAPPDATA%\SmartParkingPrototipo\config.json` com usuário/senha MQTT e chave da câmera. Copie os valores para os dispositivos e para o leitor; não publique esse arquivo.
4. Descubra o IPv4 do notebook com `ipconfig`. Use esse IP como `SP_MQTT_HOST` nos três ESP32. Reserve o endereço no roteador, se possível.
5. O celular acessa `http://IP_DO_NOTEBOOK:3001/app`. O endereço `localhost` só serve no próprio notebook. A interface ajusta o endereço da API para o host acessado no navegador.

O servidor usa API/Socket.IO em TCP 3000, interface em TCP 3001 e MQTT em TCP 1883. Se o Windows bloquear o acesso, liberar somente a rede privada da bancada. Em PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName 'Smart Parking bancada' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 1883,3000,3001 -Profile Private -RemoteAddress LocalSubnet
```

Uma rede de faculdade ou hotspot pode isolar clientes; nesse caso, a conexão entre os dispositivos não funcionará mesmo com internet. Conferir a rede e as portas antes da apresentação. O protótipo foi preparado para rede local privada; não expor as portas na internet.

Para iniciar o backend diretamente pelo código, copiar `backend/.env.example` para `backend/.env`, configurar as chaves e executar a compilação e `npm start` dentro de `backend`. O banco informado por `DB_FILE` deve estar no disco local. As dependências incluídas no ZIP são a opção portátil quando não houver instalação local completa.

## Configurar e gravar os ESP32

1. No Arduino IDE, instalar o suporte ESP32 da Espressif e a biblioteca PubSubClient.
2. Abrir `sensors/esp32/smart_parking/smart_parking.ino`.
3. Copiar `config.example.h` para `config.h`, na mesma pasta.
4. Ajustar SSID/senha do Wi-Fi, IP do notebook, porta, usuário/senha MQTT e `SP_SPOT`. Gravar uma placa com A-01, outra com A-02 e outra com A-03. O identificador de cliente será `esp32-A-01`, por exemplo.
5. Conferir o sensor e ajustar `SP_THRESHOLD_CM` somente após medir vaga vazia e alvo presente. O primeiro estado é publicado após cinco leituras concordantes. Ausência de eco gera `error`, e não `vacant`.
6. Abrir o monitor serial a 115200 e o diagnóstico web. Conferir `distanceCm`, `status`, `deviceId` e último recebimento para cada vaga.

O sketch lê o sensor localmente, filtra mudanças e publica na mudança de estado e a cada 15 s. Reconecta Wi-Fi/MQTT, anuncia desconexão pelo Last Will e informa falhas de eco. O servidor considera o nó indisponível após 45 s sem leitura recente. Mensagens retidas recebidas na assinatura não servem para autorizar uma vaga; aguarda-se mensagem ao vivo.

## Preparar o leitor Python

Instale uma versão de Python compatível com os pacotes EasyOCR/PyTorch para Windows x64. Se a instalação atual não encontrar os pacotes binários, use Python 3.11 x64 em ambiente separado. O aplicativo web não depende de Python, mas o OCR depende.

No PowerShell, na raiz do projeto, executar o preparador (instala PyTorch CPU, dependências, OpenCV com interface gráfica e modelos):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1
```

Se já houver outro Python compatível, passar `-PythonExe C:\caminho\python.exe` ao preparador. Ele mantém os pacotes no ambiente exclusivo do protótipo. A preparação dos modelos exige internet e pode ocupar espaço considerável por causa do PyTorch. Fazer isso antes do dia da banca; o leitor pode usar os modelos já presentes sem serviço externo de OCR.

Com o servidor ativo, executar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Local A-02
```

O inicializador lê a chave de `config.json`, usa a webcam 0 e mostra a imagem. Para outra webcam, passar `-Camera 1`. Fechar outros programas que estejam usando a câmera. O ponto A-02 deve ficar com leitor comunicando no diagnóstico. Duas leituras iguais consecutivas antecedem o envio da placa. Se o backend responder com erro, o leitor tenta novamente; ele não considera o envio concluído.

### Alternativa com regiões da mesma imagem

Se uma posição fixa da webcam permitir ler nitidamente os cartões da entrada e das três vagas, é possível atribuir uma região da imagem a cada ponto. A câmera deve mostrar a frente dos cartões: uma vista de cima não lê placas horizontais automaticamente.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -ConfigurarRegioes
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Regioes "$env:LOCALAPPDATA\SmartParkingPrototipo\regioes.json"
```

Na configuração, selecionar cada área com o mouse e confirmar com Enter; cancelar uma área para não usá-la. As áreas precisam ser distintas e não sobrepostas. Depois de configuradas, não mover a webcam nem os pontos. Essa opção associa OCR à região configurada; não rastreia veículos em movimento. Quatro recortes pequenos podem prejudicar a leitura ou deixar o processamento lento. Se o enquadramento não funcionar, manter a opção de ponto fixo A-02 com entrada manual, já suficiente para o roteiro abaixo.

## Roteiro físico para a banca

1. Deixar as três vagas vazias, com eco de fundo válido, e confirmar três sensores disponíveis em `/hardware`.
2. Na tela `/cancela`, cadastrar `ABC1D23`: deve receber A-01. Cadastrar `DEF2G34`: deve receber A-02. Abrir o app de cada ticket, inclusive um no celular.
3. Aproximar e retirar rapidamente um alvo na A-01. Antes de 10 s de presença confirmada, a reserva deve ser preservada e o evento registrado como falso positivo.
4. Levar o carrinho/cartão `ABC1D23` à **A-02**. A câmera fixa deve ler essa placa e o sensor deve informar presença. Manter o alvo por mais de 10 s.
5. Conferir: `ABC1D23` fica associado à A-02 e `DEF2G34` recebe A-01. O app do segundo ticket deve atualizar sem recarregar.
6. Levar o segundo alvo à A-01. Como essa vaga não possui câmera no roteiro de ponto fixo, explicar que a presença é real e a associação usa o titular da reserva; não afirmar leitura automática de sua placa.
7. Retirar o alvo da A-02: o ticket registra saída e a vaga entra em vacância por **120 s**. Aguardar a reoferta ou mostrar a contagem e explicar o parâmetro. O modo físico não usa o tempo acelerado da demonstração.
8. Mostrar telemetria e histórico em `/hardware` e criar um backup com a chave configurada. Reiniciar o servidor em ensaio prévio para comprovar que tickets e reservas retornam; após reiniciar, as vagas aguardam mensagens ao vivo dos sensores.

Se houver erro de OCR, informar a placa manualmente em `/cancela` permite a entrada; isso não comprova identificação automática na vaga. Antes de apresentar realocação física, obter uma leitura correta na A-02. O modo de simulação pode servir de contingência, identificado como tal e usando outro banco.

## Banco de dados adotado

**SQLite**, com acesso pelo backend via `better-sqlite3`. Não instalar MySQL, PostgreSQL ou um banco nos ESP32. Os dispositivos transmitem leituras; somente o servidor grava no banco. No inicializador portátil, o arquivo é `%LOCALAPPDATA%\SmartParkingPrototipo\smartparking-hardware.db`, fora do pendrive e da pasta de versão. Atualizar o ZIP não apaga esse arquivo.

| Tabela | Conteúdo |
| --- | --- |
| `spots` | Estado atual das três vagas e vínculos com tickets |
| `tickets` | Placa, situação, horários, vaga original/atual e linha do tempo |
| `waiting_queue` | Ordem FIFO de tickets que perderam a reserva sem alternativa |
| `operational_state` | Estado de recuperação: mapa, tickets, fila, sequência, confirmações e cache de placas |
| `parking_events` | Histórico de reservas, ocupação, saídas, realocações e falsos positivos |
| `hardware_readings` | Últimas 10.000 mensagens aceitas de MQTT/OCR e horário de recebimento |

As tabelas de estado e o registro de recuperação são gravados em uma transação SQLite. O histórico de eventos é gravado separadamente; não existe garantia de uma única transação abrangendo uma sequência inteira de eventos e notificações de rede. Notificações não recebidas são reconciliadas por consulta ao estado após reconectar. O banco usa WAL, `synchronous=FULL` e espera de bloqueio de 5 s.

Ao reiniciar, a aplicação recupera tickets, reservas, fila e sequência. Os indicadores de conexão começam sem confirmação: uma leitura antiga não prova a presença atual. Confirmação de ocupação e vacância aguardam nova leitura válida e retomam com intervalo completo, de forma conservadora. Uma reserva continua vinculada ao seu ticket mesmo com o sensor indisponível. Isso preserva o vínculo, sem inventar a condição física após uma interrupção.

O botão de backup usa a API de backup do SQLite; o arquivo resultante fica em `%LOCALAPPDATA%\SmartParkingPrototipo\backups`. Copiar os backups para outro dispositivo. Para restaurar, encerrar o servidor e substituir o banco por um backup íntegro, preservando também uma cópia do banco anterior e de seus arquivos auxiliares. Não copiar isoladamente um `.db` aberto ignorando seus arquivos WAL/SHM. Não hospedar o arquivo de banco em compartilhamento de rede.

Fontes técnicas: [SQLite WAL](https://www.sqlite.org/wal.html), [API de backup](https://www.sqlite.org/backup.html), [EasyOCR](https://github.com/JaidedAI/EasyOCR), [PubSubClient](https://github.com/knolleary/pubsubclient).

## Contratos da integração

MQTT na porta 1883, tópico `parking/A/A-02`, por exemplo:

```json
{"deviceId":"esp32-A-02","status":"occupied","valid":true,"distanceCm":35.4,"uptimeMs":54000,"rssi":-55,"seq":12}
```

`status` aceita `occupied`, `vacant`, `error` e `offline`. No modo hardware, mensagens de ocupação/vacância exigem `deviceId` correspondente à vaga, `valid=true` e distância numérica positiva até 600 cm. Isso é uma validação de formato, não substitui a faixa útil real do sensor. Setor/vaga devem coincidir com o tópico; JSON inválido, tópico errado e identidade divergente são descartados. O erro conserva a condição operacional e suspende contagens, sem liberar a vaga.

O leitor envia `POST /api/lpr`, com `{"placa":"ABC1D23","local":"A-02"}` e cabeçalho `x-hardware-key`; `local=entrada` emite ou recupera o ticket ativo. A placa não cria presença. Uma placa desconhecida na reserva, quando identificada, preserva a ocupação observada e realoca o titular; sem identidade, continua existindo a limitação de associar a presença ao titular da reserva.

`POST /api/hardware/camera` comunica o ponto e o estado do leitor. `GET /api/hardware`, `/api/hardware/leituras` e `/api/historico` alimentam o diagnóstico. `POST /api/banco/backup` cria a cópia consistente. MQTT pode usar usuário/senha; LPR, diagnóstico de câmera e backup verificam a chave quando configurada. Esses controles não implementam login de operadores, criptografia de transporte nem autorização completa das consultas gerais/Socket.IO. Usar cartões fictícios e rede privada no ensaio.

## Verificações e pendências reais

`testes/verificar-hardware.mjs` inicia uma instância isolada, usa MQTT/HTTP/Socket.IO, verifica desconexões, backup e reinício com banco temporário próprio. Não depende das peças e não mede seu desempenho. `testes/verificar-integracao.mjs` e `testes/verificar-demo.mjs` exercitam o modo separado de simulação.

Antes da banca, faltam confirmar fisicamente: revisão/pinagem do sensor, divisores e alimentação, gravação/compilação para a placa efetiva, distância de montagem, interferência entre sondas, leitura dos cartões pela webcam e acesso pelo celular na rede escolhida. Esta implementação prepara o software para receber os periféricos; não declara ensaios físicos que ainda não foram feitos.
