# Conferência do Smart Parking nesta máquina — 12 de dezembro de 2026

## Resultado

**O servidor, as interfaces e o SQLite iniciam nesta máquina pelo pacote portátil. O protótipo físico completo ainda depende da preparação do OCR, das ferramentas ESP32, da configuração das placas e do ensaio da rede e dos periféricos.**

Os testes desta revisão usaram bancos temporários separados. Não foram emitidos tickets fictícios nem enviadas leituras simuladas ao banco operacional.

## Ambiente efetivamente encontrado

| Item | Situação observada |
| --- | --- |
| Projeto | `E:\sp-allinone`, pendrive FAT32 |
| Sistema | Windows 11 Pro, 64 bits |
| Node global | 24.12.0; o pacote também contém seu runtime próprio |
| npm global | 11.6.2 |
| Rede com gateway | Ethernet, IPv4 `192.168.0.3` na conferência |
| Perfil de rede | Público; não foi alterado nesta revisão |
| Câmera registrada no Windows | Brio 100; também existe dispositivo Iriun Webcam |
| ESP32 por USB | Nenhum identificado; apenas COM1 de comunicação genérica |
| Sensores no servidor | Nenhuma leitura ao vivo disponível para A-01, A-02 ou A-03 |
| Leitores de câmera no servidor | Nenhum ativo |
| Python do leitor | Ambiente `%LOCALAPPDATA%\SmartParkingPrototipo\python` ausente |
| Python registrado pelo launcher antigo | 3.14; não substitui automaticamente o ambiente compatível esperado pelo preparador |
| OCR no Python conferido | NumPy, OpenCV, EasyOCR e PyTorch não encontrados |
| Modelos OCR no perfil | Não encontrados na pasta padrão `.EasyOCR\model` |
| Arduino CLI | Executável presente em `.setup\arduino-cli` |
| Core e biblioteca Arduino | Nenhuma plataforma e nenhuma biblioteca instaladas no perfil consultado; ESP32 e PubSubClient precisam de preparação |
| Arduino IDE | Executável disponível em `.setup\arduino-ide`; atalho ajustado para aproveitar essa cópia |

Os relatórios de 9 e 10 de dezembro descrevem o outro computador. Seus registros de Python instalado, ferramentas preparadas, firewall e câmeras ensaiadas não comprovam que esses componentes estejam preparados neste Windows.

## Correções aplicadas

### Endereço do QR

O seletor de endereço considerava `vEthernet` equivalente a Ethernet física. Neste Windows, isso gerava um QR com `172.29.144.1`, endereço de adaptador virtual, apesar de a rede da bancada estar em `192.168.0.3`.

`frontend/lib/public-origin.ts` agora prioriza nomes de interfaces físicas e reduz a prioridade de adaptadores virtuais/VPN. Preserva o endereço solicitado quando ele corresponde a uma interface disponível. Foram acrescentadas três verificações em `testes/ticket-qr-alertas.mjs` para cobrir esse comportamento.

A seleção continua dependendo das interfaces disponíveis. Em uma máquina com várias redes físicas, confira o endereço do QR e a rede realmente usada pelo celular.

### Atalho do Arduino

`atalhos/ABRIR-ARDUINO.cmd` procurava exclusivamente uma instalação no perfil do outro computador. Agora utiliza também a cópia existente em `.setup\arduino-ide\Arduino IDE.exe` quando a instalação do perfil não estiver disponível.

### Diagnóstico e documentação de entrada

`scripts/DIAGNOSTICAR-BANCADA.ps1` passou a avisar sobre ambiente Python ausente, core ESP32 não encontrado no perfil padrão e diferenças entre os dados MQTT do `config.h` principal e os dados desta máquina. Os valores secretos não são exibidos.

O README foi corrigido para distinguir os registros históricos da instalação atual, mencionar o token individual na URL do motorista e descrever os controles de acesso existentes.

### Código compilado e pacote

O backend foi recompilado em diretório local isolado. O frontend foi compilado em produção com API padrão na porta 3000. O pacote portátil recebeu a correção do QR e as versões atuais do leitor Python e do firmware que estavam diferentes das cópias internas antigas. O `backend/dist` da pasta do projeto foi sincronizado com a compilação conferida.

Pacote corrigido:

```text
pacote\SMART-PARKING-PORTATIL.zip
SHA-256: CE90508CBB92444D1B0DB24562A6F07407D33EB93BA6F527ACE52B689DA0B9CF
Tamanho: 148017555 bytes
Manifesto: 175 arquivos próprios
```

CRC, hashes do manifesto e compatibilidade dos arquivos vazios foram conferidos. O pacote não inclui banco operacional, `.env`, `.env.local` ou `config.h` privado.

## Verificações executadas

| Verificação | Resultado |
| --- | --- |
| Integridade do pacote recebido | SHA-256 correspondente, CRC aprovado, 174 hashes próprios aprovados |
| Backend TypeScript | Verificação e compilação aprovadas |
| Frontend TypeScript e produção | Verificação de tipos e build aprovados |
| Contrato físico MQTT/HTTP/Socket.IO | 46 asserções aprovadas, banco e portas isolados |
| Prazo, identidade e acesso individual | 32 verificações aprovadas; inclui recuperação, cronômetro, token e isolamento |
| Regras de alerta e endereço do QR | 15 verificações aprovadas, incluindo os três casos novos de rede |
| Regressão de integração | Nove cenários e 141 asserções aprovados |
| Fluxo demo | Oito etapas, realocação, saída, histórico, 36 vagas livres e interrupção/reset aprovados |
| Navegador | Emissão, QR LAN, reabertura sem duplicar ticket, impressão PDF, som, realocação, fila e nova vaga aprovados |
| Expiração no navegador | Contagem regressiva, encerramento e duração congelada aprovados |
| Acesso no build de produção | Sessão local, bloqueio remoto, chave em runtime e QR individual aprovados |
| Python sem OCR | Sintaxe, normalização, extração, regiões e contrato HTTP com chave aprovados, sem acessar webcam/API operacional |
| PowerShell | Sintaxe dos scripts aprovada, incluindo o diagnóstico alterado |
| SQLite operacional | `quick_check = ok`; três vagas e zero tickets antes da inicialização |
| Inicialização portátil | Servidor, broker e site iniciados nesta máquina |

O teste de navegador em portas alternativas utilizou frontend configurado para a API isolada. A compilação de produção destinada ao pacote utiliza a porta padrão 3000. Uma compilação com essa porta fixa não deve ser usada como se estivesse configurada para outra API de teste.

O aviso de Browserslist desatualizado e o aviso de tipo de módulo ao importar TypeScript no teste de alertas não impediram os builds ou testes. Não foi alterado o tipo de módulo do projeto apenas para ocultar esses avisos.

## Pendências para usar os periféricos aqui

### 1. Preparar o leitor neste Windows

Instalar uma versão compatível do Python, conferir sua seleção e executar na pasta do projeto:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-CAMERA.ps1
```

O script usa `py -3.11` por padrão e aceita `-PythonExe` com um executável compatível. Instalar apenas o aplicativo web não instala OCR. Os arquivos compactados de modelos em `.setup\downloads` não equivalem aos modelos preparados no perfil do leitor.

Depois, configurar visualmente a câmera e o ponto observado pelo menu C e iniciar o leitor apropriado. A detecção da Brio pelo Windows não comprova que a captura e o reconhecimento de placas já foram testados nesta máquina.

### 2. Preparar o suporte de compilação ESP32

O Arduino CLI está presente, mas faltam o core Espressif e PubSubClient no perfil atual. O preparador existente é:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\PREPARAR-ESP32.ps1
```

Esse procedimento instala os componentes necessários e compila uma cópia isolada com configuração de exemplo; não grava uma placa. A compilação física não foi executada nesta revisão porque o suporte não estava instalado.

### 3. Reconfigurar e gravar as placas

O `config.h` principal ainda continha broker **10.136.48.115**, diferente do servidor atual **192.168.0.3**, e senha MQTT diferente das credenciais desta máquina. Portanto, esse arquivo não pode ser enviado às placas esperando comunicação com o servidor atual.

As credenciais originais do servidor desta máquina foram preservadas. O inicializador atualizou os endereços locais e criou a chave operacional necessária, com cópias de segurança da configuração.

Use a opção 6 de `INICIAR.cmd` para preparar os três sketches privados com o SSID de 2,4 GHz, senha do Wi-Fi e IPv4 corretos. Confira A-01, A-02 e A-03, e grave cada placa pela porta USB correspondente. Isso exige as placas conectadas e cabos de dados.

Este computador está ligado por Ethernet. O ESP32 pode usar o Wi-Fi do mesmo roteador se houver comunicação entre as redes. O assistente automático da opção A exige uma conexão Wi-Fi no próprio computador; não é o caminho adequado para extrair automaticamente dados de uma conexão apenas Ethernet.

Nenhuma placa foi gravada, e nenhuma senha de Wi-Fi ou MQTT foi substituída no `config.h` principal durante esta conferência.

### 4. Conferir rede e firewall

O perfil atual é Público e não foi encontrada uma regra específica Smart Parking no firewall desta máquina. O acesso local no notebook não comprova acesso do celular ou dos ESP32 através do firewall.

Em uma rede de bancada confiável, conferir o perfil apropriado e configurar uma regra limitada às portas 1883, 3000 e 3001 e à sub-rede local. O script `scripts\CONFIGURAR-FIREWALL.ps1` existente atende o perfil Privado e precisa de privilégios administrativos. O atalho de regra para banca pública existente foi escrito para uma interface chamada Wi-Fi; não deve ser aplicado por suposição à Ethernet atual.

Não houve alteração de perfil de rede ou de regra de firewall nesta revisão.

### 5. Ensaiar presença e identificação em cada ponto necessário

Conferir alimentação, adaptação de ECHO, modelo/revisão e modo dos AJ-SR04M, distâncias, eco de fundo e interferência entre sondas.

**A regra nova exige presença e identidade para confirmar o estacionamento do titular no modo físico.** Uma câmera fixa em A-02 não confirma por imagem o titular em A-01. É necessário configurar cobertura/recortes legíveis para os pontos usados ou adequar o roteiro à cobertura real. A reserva pode expirar se o estacionamento não for identificado no prazo.

Não atribuir identificação visual às vagas que a câmera não observa. Não confundir a ocupação física detectada com o vínculo de estacionamento confirmado do ticket.

## Documentação ainda desatualizada

O código passou pelos testes listados, mas não é correto afirmar que toda a documentação acompanhou todas as atualizações:

- Há guias antigos que descrevem o funcionamento sem expiração de reserva e sem token individual.
- O artigo Word ainda usa a referência JSN-SR04T e não incorpora a identificação AJ-SR04M informada posteriormente.
- O artigo contém a explicação antiga de associação ao titular sem identidade; a regra física atual exige identificação para confirmar seu estacionamento.
- A leitura técnica do artigo não encontrou as novas explicações de expiração e token individual.
- Os slides também não incorporam explicitamente essas duas funcionalidades recentes.

O artigo e os slides não foram reescritos nesta conferência. O Word não foi modificado. Para uma revisão futura, preservar sua estrutura/layout e conferir as regras recentes antes de declarar o conjunto sincronizado.

## Dados preservados e como abrir

Backup consistente do banco antes da inicialização e cópia da configuração anterior:

```text
C:\Users\lekla\AppData\Local\SmartParkingRevisao\revisao-20261212\
```

Essa pasta também guarda o pacote anterior, as evidências de teste e as cópias dos arquivos substituídos. Contém configuração privada; não deve ser publicada.

Para uso normal, abra `INICIAR.cmd`, opção 1. Painel local:

```text
http://localhost:3001
http://localhost:3001/hardware
```

No celular, use o QR individual emitido pela cancela; a versão atual exige código e token. O painel operacional não é disponibilizado ao motorista apenas por ele estar na mesma rede.

**Esta conferência aprova o funcionamento computacional observado. Não substitui o ensaio físico integral nem declara o artigo pronto para submissão.**

Conferência após ativar o pacote corrigido: portas 1883, 3000 e 3001 atendidas pelo runtime `CE90508CBB92-hardware`; painel, cancela, diagnóstico, roteiro e aplicativo responderam HTTP 200. O banco operacional continuou com zero tickets, e as credenciais MQTT e a chave de hardware anteriores foram preservadas. Os serviços de testes nas portas alternativas foram encerrados. O servidor físico foi deixado ativo para uso local.

**Atualização posterior desta mesma data:** a pedido do usuário, o artigo, seu espelho `MONOGRAFIA.md` e a referência AJ-SR04M foram atualizados. A pendência editorial apontada acima descreve a situação anterior a essa intervenção. Consulte [ATUALIZACAO_ARTIGO_2026-12-12.md](ATUALIZACAO_ARTIGO_2026-12-12.md) para o conteúdo e a validação da alteração. Os slides e as pendências de instalação física continuam separados dessa atualização.
