# Validação dos patches fornecidos — 15 de dezembro de 2026

Origem: `Tarefas_do_Leandro.pdf`, `eco-comentario-firmware.patch` e `retencao-placas.patch`, fornecidos pelo usuário.

## Firmware

Foi alterado somente o comentário de ligação do ECHO no início de `sensors/esp32/smart_parking/smart_parking.ino`. O usuário confirmou que a alimentação do sensor vem do pino 3V3. Não se trata de medição instrumental da tensão ou de alteração da lógica do firmware. Não é necessário regravar as placas por essa alteração de comentário.

Commit específico: `a57b822` — enviado para `origin/main`.

## Retenção de placas

Aplicado o patch de retenção, com:

- Prazo padrão de 86.400 segundos a partir do encerramento de tickets com status `saiu` ou `expirado`.
- Substituição da placa por `REMOVIDA` nesses tickets e atualização dos vouchers correspondentes e da persistência.
- Exclusão de leituras LPR anteriores ao limite temporal, contado pelo recebimento da leitura.
- Preservação da placa de tickets ativos.
- Varredura ao iniciar o servidor e depois a cada 3.600 segundos, por padrão.
- Configuração `secure_delete=ON` no SQLite.

O intervalo de varredura significa que o descarte ocorre na primeira varredura após o prazo: em operação contínua com a configuração padrão, entre 24 e aproximadamente 25 horas após o encerramento. Não é um agendamento individual exato no segundo em que completa 24 horas.

A rotina tem escopo definido: tickets, vouchers, cache antigo e leituras LPR. Não representa apagamento de todas as cópias possíveis da placa. Backups anteriores, imagens/arquivos externos e registros recentes de interface não são saneados por esse patch. `secure_delete` não constitui garantia de eliminação forense de backups, WAL ou dispositivos de armazenamento.

Além do patch, os dois arquivos de exemplo de ambiente foram sincronizados. O comentário de `secure_delete` foi tornado preciso, sem alterar a lógica do patch recebido.

## Testes executados

Backend compilado com TypeScript. Execuções com Node 24.12.0 e dependências preparadas no ambiente local de auditoria, em bancos SQLite temporários e portas isoladas:

| Teste | Resultado |
| --- | --- |
| `testes/verificar-retencao-placas.mjs` | 20 asserções aprovadas |
| `testes/verificar-integracao.mjs` | 9 cenários e 141 asserções aprovadas |
| `testes/verificar-demo.mjs` | Fluxo completo, interrupção e reset aprovados |

O teste de retenção utiliza prazo acelerado de 3 segundos e varredura de 1 segundo. Verifica descarte após expiração, preservação de ticket estacionado, tabelas e recuperação, leituras antigas, arquivo principal após checkpoint, nova emissão e reinício. Esses resultados não equivalem a uma espera experimental real de 24 horas nem cobrem toda cópia externa possível.

Evidências completas ficam no diretório local de auditoria `SmartParkingRevisao/retencao-20261215`. Nenhum teste criou tickets no banco operacional da bancada.

## Execução do protótipo

O pacote portátil foi atualizado com o backend compilado e os arquivos alterados. Sua integridade e seu manifesto são verificados antes da substituição. A implantação não reinicia automaticamente os serviços: para utilizar a versão nova, encerrar a câmera com ESC e executar a opção 1 de INICIAR.cmd. O inicializador reconhece a versão anterior do pacote e a substitui. A rotina de retenção passará a atuar no banco operacional ao iniciar o backend novo.

## Itens experimentais

Não foram executados fisicamente ensaios com 20 tentativas com alvo e 20 sem alvo, nem medições de tempo de tela/OCR. Esses itens do PDF são opcionais e dependem de manipulação da bancada e registros reais do usuário. Não foram atribuídos números a medições ausentes.

O artigo não foi alterado. O autor responsável pela edição deve utilizar o hash da versão que escolher referenciar e, ao descrever a retenção implementada, respeitar seu escopo e o intervalo de varredura documentados acima.
