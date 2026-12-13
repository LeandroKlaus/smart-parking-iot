# Prazo para estacionar, cronometro e acesso do motorista

Atualizacao de 10 de dezembro de 2026.

## Vida do ticket

1. Na emissao, o ticket recebe um prazo de **120 segundos**, contado do horario original da entrada.
2. O QR abre uma pagina individual com placa, vaga atual, contagem regressiva para estacionar, duracao desde a emissao e historico daquele ticket.
3. No modo fisico, a presenca estavel do sensor e a placa identificada pela camera da vaga confirmam o estacionamento. Apenas enxergar uma placa sem presenca nao estaciona; apenas presenca sem identificar o titular mantem o ticket aguardando identificacao.
4. Confirmado o estacionamento, o prazo de chegada deixa de ser aplicado. O cronometro de duracao continua contando desde a emissao.
5. Quando o sensor confirma a ausencia na vaga ocupada pelo ticket, ele registra saida, encerra o ticket e congela sua duracao.
6. Se nao houve estacionamento identificado dentro do prazo, o ticket fica **expirado**, perde a reserva e congela sua duracao. O historico permanece salvo.

Se o alvo chega antes do fim do prazo e a confirmacao de presenca ja esta em andamento, o servidor permite terminar essa confirmacao de ate 10 segundos. O aplicativo informa que esta concluindo uma chegada detectada no prazo. A reserva nao recebe um novo periodo de 2 minutos.

Se o ticket expirar enquanto a vaga estiver ocupada por um objeto ou veiculo nao identificado, aquela vaga continua ocupada. Se estiver sem sensor valido, continua indisponivel. A reserva vencida e removida; a oferta ainda depende da situacao fisica real.

O prazo fica salvo no SQLite. Reabrir o QR, repetir uma leitura da camera de entrada ou reiniciar o servidor nao renova a contagem. Durante uma realocacao ou espera em fila, vale o prazo original para o motorista que ainda nao estacionou.

## As duas contagens de 2 minutos

| Contagem | Comeca quando | Resultado |
| --- | --- | --- |
| Prazo para estacionar | Ticket emitido | Cancela a reserva se nao houver chegada/estacionamento identificado no prazo |
| Vacancia depois da saida | Sensor detecta que o veiculo saiu | Aguarda ausencia valida e estavel antes de ofertar novamente a vaga |

O cronometro total do ticket e outra informacao: conta da emissao ate a saida ou expiracao, incluindo o tempo do motorista a caminho da vaga.

## Acesso pelo QR

- Cada ticket tem uma chave individual aleatoria, persistida no banco. O QR contem codigo e chave.
- O motorista recebe somente as atualizacoes do proprio ticket. Trocar apenas o codigo na URL nao libera outro ticket.
- A pagina do motorista nao tem painel, banco, mapa geral, lista de tickets nem botoes para trocar de ticket.
- As paginas e APIs operacionais exigem a sessao da operacao. No notebook, abra **http://localhost:3001** para iniciar essa sessao automaticamente.
- Pelo celular na rede, o acesso ao painel ou a cancela e bloqueado. Use o QR para acompanhar o ticket.
- O operador pode consultar tickets existentes e imprimir seus QR Codes na cancela. O acesso individual do motorista permanece valido para consultar o encerramento e o historico.

Depois desta atualizacao, reabra os tickets pela cancela para obter os novos QR Codes com chave individual. Links antigos que contem apenas o codigo do ticket nao concedem acesso individual pelo celular.

O QR pode ser compartilhado por quem o possui e da acesso ao respectivo ticket. A permissao operacional nao e incluida nele.

## Como demonstrar o caso de abandono

1. Inicie o prototipo e obtenha uma vaga livre com sensor valido.
2. Emita um ticket, escaneie o QR e veja a contagem proxima de 02:00.
3. Mantenha o sensor medindo o fundo vazio e nao coloque o veiculo na vaga.
4. Ao fim do prazo, observe **Ticket expirado**, a reserva cancelada e o cronometro total congelado.
5. Com a vaga fisicamente vazia e saudavel, ela pode ser ofertada novamente.
6. Atualize a pagina do ticket expirado: ele continua encerrado, com os mesmos horarios.

## Como demonstrar estacionamento e saida

1. Emita outro ticket e abra seu novo QR.
2. Antes do prazo acabar, coloque alvo e cartao da placa na vaga observada por sensor e camera configurados naquele ponto.
3. Confira a placa no leitor e a presenca valida no diagnostico. Aguarde a confirmacao de presenca.
4. O aplicativo mostra **Estacionado**, horario da confirmacao e duracao total ainda aumentando. A contagem para chegar desaparece.
5. Aguarde mais de 2 minutos se quiser comprovar que um ticket estacionado permanece ativo.
6. Retire alvo e cartao, deixando eco valido do fundo. O ticket registra saida e sua duracao fica fixa.
7. A vaga segue sua contagem de vacancia de 120 segundos para ser oferecida novamente.

Para o roteiro de realocacao com DEF na A-01 e ABC na A-02, cada ponto precisa de sensor e leitura da placa correspondente para confirmar o titular. Com uma camera fixa em A-02, a outra vaga pode ter presenca observada, mas o estacionamento do seu ticket depende da identificacao naquele ponto.

## Avisos e registros

O aviso visual de realocacao e expiracao aparece na pagina aberta. O motorista pode ativar o som. O aplicativo continua sem notificacao push quando fechado.

Os registros de tickets, horarios e eventos sao preservados no banco. Reservas antigas que nunca estacionaram e ja ultrapassaram o prazo sao encerradas ao carregar esta versao. Foi previsto backup antes de aplicar a atualizacao no banco operacional.
