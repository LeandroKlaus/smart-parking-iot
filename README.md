# Smart Parking — protótipo integrado

Sistema de alocação dinâmica de vagas, com presença por ESP32/MQTT, identificação por webcam/OCR, realocação, fila e acompanhamento por ticket. Conferência local de 12 de dezembro de 2026: [resultado e pendências desta máquina](documentacao/relatorios/REVISAO_LOCAL_2026-12-12.md).

## Pastas e uso diário

Abra **INICIAR.cmd** para escolher entre iniciar o protótipo, consultar o banco, fazer backup, usar a câmera, preparar placas e abrir o guia ou os slides.

| Pasta | Conteúdo |
| --- | --- |
| `atalhos/` | Arquivos CMD para abrir as funções com dois cliques |
| `scripts/` | Comandos PowerShell de operação, preparação e verificação |
| `testes/` | Verificações de software em JavaScript |
| `documentacao/guias/` | Montagem, integração e guia deste computador |
| `documentacao/artigo/` | Artigo Word, monografia e referências |
| `documentacao/relatorios/` | Registros de revisão e preparação |
| `apresentacao/` | Slides, falas, estudo da banca e cartões de placas |
| `pacote/` | ZIP portátil, SHA-256 e instruções do pacote |
| `backend/`, `frontend/`, `sensors/` | Código do sistema e dos dispositivos |
| `ferramentas/` | Utilitários Python para banco e verificação do OCR |

As pastas com ponto no início guardam configurações, ferramentas instaladas, logs e cópias de segurança. O banco e as credenciais continuam fora do projeto, em `%LOCALAPPDATA%\SmartParkingPrototipo`. Os relatórios antigos preservam os caminhos registrados na época da verificação.

## Começar

**Atualização ao vivo:** o mapa mostra o estado da vaga e a leitura atual do sensor (presença/ausência e distância). Mensagens MQTT alimentam o log, e o painel recupera o estado ao abrir ou reconectar. Presença inicia a confirmação de 10 segundos; ausência após ocupação inicia a confirmação de vacância de 120 segundos. A indicação do sensor muda ao receber a mensagem, enquanto a disponibilidade respeita esses prazos e a saúde do dispositivo.

**Tema claro/escuro:** use o botão no canto superior direito de qualquer tela. O modo claro usa fundo e cartões brancos; a escolha fica salva neste navegador, inclusive após recarregar a página.

**Gravar as placas sem abrir o Arduino IDE:** feche o IDE/Monitor Serial, conecte somente a placa a gravar por USB e use **G** no `INICIAR.cmd`. Digite **1**, **2** ou **3** para A-01, A-02 ou A-03. O comando sincroniza a rede e as credenciais, gera a configuração individual, detecta a porta USB, compila e grava. As outras placas continuam funcionando por Wi-Fi, alimentadas por carregadores USB. Cada placa deve ter uma vaga diferente. Por Ethernet, o Wi-Fi registrado é preservado; nome e senha de uma rede nova precisam estar disponíveis no Windows conectado por Wi-Fi ou ser cadastrados uma vez.

**Prazo e acesso individual:** cada ticket tem 2 minutos para iniciar o estacionamento, contagem regressiva e cronometro total. O QR inclui uma chave propria e abre somente o acompanhamento daquele motorista. O painel fica acessivel pelo notebook usando localhost. Veja [PRAZO_E_ACESSO_MOTORISTA.md](documentacao/guias/PRAZO_E_ACESSO_MOTORISTA.md).

**Ticket, QR Code e alertas:** no painel, abra **Passo a passo** (`/roteiro`). Veja [GUIA_TICKET_QR_E_REALOCACAO.md](documentacao/guias/GUIA_TICKET_QR_E_REALOCACAO.md). A cancela gera QR local com endereco da rede e impressao; o motorista acompanha o ticket e pode ativar som para avisos de realocacao.

**Varias webcams:** no menu, **C** escolhe cameras e pontos com previa; **M** inicia reconhecimento simultaneo. Veja [MULTIPLAS_CAMERAS.md](documentacao/guias/MULTIPLAS_CAMERAS.md) para configuracao, resolucao, FPS e regioes.

**Bancada e vídeo do fluxo completo:** siga [FLUXO_COMPLETO_BANCADA.md](documentacao/guias/FLUXO_COMPLETO_BANCADA.md). Inclui inicialização, gravação individual dos ESP32, leitura dos sensores, seleção da Brio 100, realocação, saída, banco e roteiro do vídeo. No menu, **7** abre esse guia e **D** mostra o diagnóstico.

**Preparação por computador:** os arquivos em `GUIA_DESTE_COMPUTADOR.md` e `PREPARACAO_DESTE_COMPUTADOR.txt` descrevem uma instalação anterior em outra máquina. A presença deles no pendrive não instala Python, modelos de OCR ou suporte ESP32 neste Windows. Consulte a [conferência local atual](documentacao/relatorios/REVISAO_LOCAL_2026-12-12.md) antes de seguir os caminhos históricos.

**Bancada física:** executar `atalhos/INICIAR-PROTOTIPO.cmd`. Abrir o painel em `http://localhost:3001` e o diagnóstico em `/hardware`. O modo físico usa A-01, A-02 e A-03. As vagas só são ofertadas após mensagens válidas e recentes dos sensores. A entrada exige placa e não gera identificadores veiculares aleatórios.

**Simulação separada:** executar `atalhos/APRESENTAR-NO-NOTEBOOK.cmd`. Esse modo usa 36 vagas, banco próprio e roteiro `/demo`. Ele não é usado para comprovar desempenho dos periféricos.

O pacote inclui Node Windows x64, dependências e as telas compiladas. Nas portas padrão, a interface inicia com `next start`; ao escolher porta alternativa de API, utiliza o modo de desenvolvimento para aplicar essa configuração. O backend é compilado. O OCR precisa de Python, pacotes e modelos preparados separadamente.

## Documentos

- [INSTALAR_PYTHON_ESP32_NESTE_PC.md](documentacao/guias/INSTALAR_PYTHON_ESP32_NESTE_PC.md): instalação detalhada do Python/OCR, suporte Espressif e PubSubClient; configuração das placas para este computador.
- [MANUAL_MONTAGEM_E_TESTE.md](documentacao/guias/MANUAL_MONTAGEM_E_TESTE.md): passo a passo para iniciantes, da identificação das peças aos testes físicos de realocação, fila, falhas e backup.
- [GUIA_ESTUDO_BANCA.md](apresentacao/GUIA_ESTUDO_BANCA.md): explicação do projeto, conteúdo dos slides, falas auxiliares e perguntas para estudo.
- [PROTOTIPO_FINAL.md](documentacao/guias/PROTOTIPO_FINAL.md): peças, bancada com uma webcam, configuração, rede, banco, roteiro e pendências físicas.
- [INTEGRACAO_HARDWARE.md](documentacao/guias/INTEGRACAO_HARDWARE.md): contratos de comunicação e ligações de referência.
- [PLACAS-PROTOTIPO.html](apresentacao/PLACAS-PROTOTIPO.html): cartões fictícios para imprimir.
- [APRESENTACAO.md](apresentacao/APRESENTACAO.md) e [apresentacao.html](apresentacao/apresentacao.html): treze slides e falas para a banca. Yanne apresenta o início; Leandro, integração e ensaio; Paulo, resultados e conclusão.
- [Artigo](documentacao/artigo/Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx) e [MONOGRAFIA.md](documentacao/artigo/MONOGRAFIA.md): descrição técnica sincronizada. Estrutura e formatação do Word preservadas.

## Hardware de referência

Três ESP32 WROOM DevKit de 30 pinos, três sensores ultrassônicos com sonda separada e TRIG/ECHO, protoboards, jumpers, adequação de nível do ECHO quando necessário, alimentação USB, uma webcam, notebook e Wi-Fi de 2,4 GHz. A revisão dos sensores precisa ser conferida antes da montagem. Firmware individual em `sensors/esp32/smart_parking`.

Com uma webcam, o roteiro recomendado observa a A-02 e usa entrada manual. O leitor também aceita regiões configuradas de uma imagem, condicionadas a enquadramento e legibilidade. Não há identificação automática das três vagas com uma câmera fixa em apenas uma delas.

## Arquitetura

```text
ESP32 + sensor → Wi-Fi/MQTT:1883 → NestJS + Aedes → SQLite local
Webcam → Python/OpenCV/EasyOCR → HTTP:3000 ──────┘
                                               ↓
                   Socket.IO + HTTP → Next.js:3001
                      entrada · painel · motorista · diagnóstico
```

Presença e identidade são independentes. Presença estável inicia confirmação de 10 s; saída inicia vacância de 120 s no modo físico. A placa recebida permite comparar ocupante e reserva e realocar ou enfileirar o ticket prejudicado. Uma identidade diferente sem ticket ativo também permite reconhecer conflito. No modo físico, sensor e placa identificada são necessários para confirmar o estacionamento do titular. A prioridade da vaga é ordinal, sem GPS ou cálculo de rota.

Sem eco válido ou comunicação recente, a vaga não é ofertada; o servidor preserva vínculos e suspende contagens. Após reinício, recupera os dados e aguarda reconciliação ao vivo. A configuração da bancada é uma instância local, sem redundância distribuída.

## Banco

SQLite via `better-sqlite3`, em `%LOCALAPPDATA%\SmartParkingPrototipo\smartparking-hardware.db` no inicializador. `DB_FILE` permite outro caminho no servidor. Vagas, tickets, fila e estado de recuperação são persistidos em transação; eventos e últimas 10.000 mensagens aceitas completam a rastreabilidade. O modo de simulação usa `smartparking-demo.db`.

O diagnóstico cria backup consistente pela API SQLite, na pasta `backups`. O banco fica fora da pasta extraída da versão do software, preservando dados ao atualizar o pacote. Não executar o banco em compartilhamento de rede. A versão atual restringe a operação por sessão/chave e o motorista por token individual, inclusive no Socket.IO. Esses controles não acrescentam TLS ou contas individuais de operador; usar rede privada e placas fictícias nos ensaios.

## Interfaces e integração

| Endereço | Função |
| --- | --- |
| `/` | Painel; no modo físico, sem ações de simulação |
| `/cancela` | Cadastro de placa e exibição dos tickets emitidos também pelo leitor |
| `/app?ticket=CODIGO&token=CHAVE_INDIVIDUAL` | Vaga vigente e histórico do ticket; usar o QR emitido pela cancela |
| `/hardware` | Sensores, leitores, telemetria, histórico e backup |
| `/roteiro` | Orientação de uso de ticket, QR e alertas |
| `/demo` | Roteiro auxiliar habilitado somente no modo de simulação |

MQTT: `parking/<setor>/<vaga>`. Mensagem física: `{"deviceId":"esp32-A-01","status":"vacant","valid":true,"distanceCm":90}`. O firmware publica mudança e heartbeat a cada 15 s; o servidor considera 45 s sem mensagem como indisponibilidade. Tópicos e identidades são conferidos.

Leitor: `POST /api/lpr` com `placa` e `local`. A chave HTTP usa `x-hardware-key`. O inicializador físico gera as credenciais MQTT e a chave em `%LOCALAPPDATA%\SmartParkingPrototipo\config.json`. Elas não são distribuídas no ZIP nem incluídas no frontend. Configurar as três placas e executar `scripts/PREPARAR-CAMERA.ps1` antes de `scripts/INICIAR-CAMERA.ps1 -Local A-02`.

## Verificação reproduzível

- `node testes/verificar-hardware.mjs`: inicia backend isolado nas portas 3300/2883, com banco temporário e credenciais de teste; 46 asserções na revisão de 08/12/2026. Requer backend compilado e dependências instaladas; não acessa o banco operacional.
- `node testes/verificar-integracao.mjs`: nove cenários e 141 asserções. Usar servidor em APP_MODE=demo, API 3100, MQTT 1983, confirmação/vacância de 1 s e espera de 1,3 s. O script reinicia o pátio de teste; não executá-lo sobre dados de demonstração a preservar.
- `node testes/verificar-demo.mjs`: roteiro completo e interrupção/reset no modo separado de simulação.

Essas verificações usam protocolos reais, mas não ensaiam os sensores adquiridos nem medem o OCR. A lista do que conferir fisicamente está no guia. Para produção a partir do código: instalar dependências, copiar/configurar `backend/.env.example`, compilar o backend e executar; compilar o frontend com endereço de API apropriado. O pacote portátil evita depender de instalações Node existentes no notebook.
