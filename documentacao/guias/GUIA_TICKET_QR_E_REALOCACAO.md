# Ticket com QR Code e alerta de realocacao

**Atualizacao de 10/12/2026:** o ticket agora tem prazo de chegada de 2 minutos, cronometro de duracao e QR com chave individual. Consulte [PRAZO_E_ACESSO_MOTORISTA.md](PRAZO_E_ACESSO_MOTORISTA.md). A confirmacao do estacionamento fisico exige presenca e identificacao da placa na vaga.

Atualizado em 9 de dezembro de 2026. O roteiro tambem esta dentro do sistema em **Passo a passo**: `http://localhost:3001/roteiro`.

## 1. Entender a tela que voce mostrou

“Backend conectado” indica que o navegador conversa com o servidor. Na sua captura, as tres vagas estavam **Sem leitura**, com zero disponiveis. Nesse estado nao se emite ticket: falta evidencia do sensor de que uma vaga pode ser oferecida.

Abra **Dispositivos e banco** (`/hardware`). Ligue os ESP32 e confira Wi-Fi, MQTT e distancia valida. Sem eco nao significa vaga vazia: o sensor deve medir o fundo quando o alvo e retirado. Para gravar e conferir as placas, siga [FLUXO_COMPLETO_BANCADA.md](FLUXO_COMPLETO_BANCADA.md).

Uma vaga livre com sensor saudavel basta para emitir um ticket. Para a demonstracao abaixo, comece com as tres vagas livres, disponiveis e sem reservas anteriores. Se houve uma saida, aguarde os 120 s de vacancia com eco valido do fundo.

## 2. Preparar as telas

| Tela no notebook | Endereco | Uso |
| --- | --- | --- |
| Passo a passo | http://localhost:3001/roteiro | Roteiro e disponibilidade atual |
| Painel | http://localhost:3001 | Reservas, ocupacao e liberacao |
| Cancela | http://localhost:3001/cancela | Emitir, reabrir e imprimir ticket com QR |
| Dispositivos | http://localhost:3001/hardware | Sensores e cameras |

Conecte o celular ao mesmo Wi-Fi domestico. O QR calcula o endereco do notebook na rede; confira o link escrito abaixo dele. Na inspecao, esse IP era 192.168.0.4. No celular, localhost aponta para o proprio celular.

## 3. Emitir e escanear ABC1D23

1. Abra Cancela, digite **ABC1D23** e clique **RETIRAR TICKET**.
2. Com o estado inicial correto, recebe **A-01**.
3. O ticket mostra placa, codigo SP..., horario, vaga na emissao e QR Code verdadeiro.
4. No celular, aponte a camera para o QR e toque no link reconhecido.
5. O link termina em `/app?ticket=SP...`; o aplicativo ja abre naquele ticket.
6. Confira placa ABC1D23, vaga A-01 e indicador **ao vivo**.
7. Toque **Ativar som dos alertas** e ouca o teste. Mantenha a pagina aberta, o volume audivel e o Wi-Fi conectado.

Se houver camera configurada no ponto entrada, o OCR pode emitir o ticket automaticamente. Para aprender, a entrada manual e suficiente.

## 4. Imprimir e recuperar o QR

- Clique **Imprimir ticket / salvar PDF**. Escolha uma impressora instalada ou salvar em PDF no dialogo do navegador. Nao foi configurada impressao termica automatica.
- O papel inclui ticket e QR, sem formulario e botoes.
- Na cancela, use **Reabrir ticket ja emitido** para recuperar o QR sem cadastrar de novo.
- No painel, cada ticket tem **Ver QR Code / imprimir este ticket**.
- O QR aponta para o ticket, nao fixa a vaga. O papel guarda a vaga da emissao e o aplicativo mostra a atual. Nao precisa imprimir outro QR apos realocacao.

## 5. Emitir DEF4G56 e acompanhar esse motorista

1. Na Cancela, cadastre **DEF4G56**; no inicio correto, ele recebe **A-02**.
2. Escaneie seu QR em outro celular. Se so tiver um celular, acompanhe DEF nele e ABC em uma aba no notebook.
3. Ative o som no aplicativo de DEF.
4. Deixe essa tela visivel para filmar: DEF sera o motorista prejudicado pela ocupacao da vaga errada.

## 6. Provocar o conflito fisico

1. Inicie o leitor que observa **A-02**: menu 4 para uma camera, ou M com o ponto configurado corretamente para varias. Nao abra dois leitores disputando uma webcam.
2. Coloque de proposito o alvo de **ABC1D23 na A-02**, embora ABC tenha recebido A-01.
3. Apresente alvo e cartao ABC1D23 juntos, com a placa legivel. Mantenha o conjunto parado.
4. Confira a placa no leitor e a presenca valida do sensor A-02.
5. Aguarde os 10 s de confirmacao do servidor, alem do tempo necessario ao reconhecimento.
6. ABC passa a ocupar A-02; DEF recebe uma alternativa disponivel, normalmente A-01 neste roteiro.

No celular de DEF aparece:

```text
Sua vaga foi atualizada
A vaga mudou de A-02 para A-01. Siga para A-01.
[Entendi]
```

O numero da vaga muda sem recarregar. O aviso permanece ate **Entendi**, e o historico guarda a mudanca. Se o som estiver ativado e liberado pelo navegador, toca o alerta. O aplicativo de ABC tambem pode avisar sua mudanca para A-02.

Se as vagas forem outras, siga o resultado real e confira o estado inicial. Se nenhuma alternativa saudavel existir, DEF entra na fila; o aplicativo avisa e mostra uma nova vaga quando ela liberar. Nao altere o banco para forcar o roteiro.

## 7. Concluir estacionamento e saida

1. Coloque DEF na nova vaga indicada e aguarde a confirmacao do sensor.
2. Mostre os dois aplicativos e o painel: ABC na A-02 e DEF na nova vaga.
3. Retire alvo e cartao de ABC. O sensor deve voltar a medir o fundo acima do limiar.
4. O ticket registra saida e a vaga entra em vacancia. Aguarde **120 s de ausencia valida e estavel** para ela voltar a ser oferecida.
5. Repita a saida de DEF para concluir o ciclo.
6. Consulte os eventos no banco e faca backup com o servidor ainda ativo.

Desligar o ESP32 nao representa saida. Reiniciar nao cancela reservas. Conclua os ciclos para repetir sem apagar o banco.

## 8. Alcance do alerta

O aviso visual chega pelo WebSocket enquanto o motorista acompanha o ticket. O som depende do toque de ativacao e da permissao do navegador. Abrir um ticket com realocacao antiga mostra o historico sem disparar um falso alerta novo.

Este prototipo avisa dentro da pagina; nao tem notificacao push para aplicativo fechado ou telefone bloqueado. Para o ensaio, mantenha a pagina visivel, conectada e com som habilitado.

## 9. Se o QR nao abrir

1. Confira o mesmo Wi-Fi nos dois aparelhos.
2. O link sob o QR deve usar o IP do notebook, nao localhost.
3. Digite o link no celular para distinguir leitura do QR de falha de rede.
4. Confira perfil Privado do Wi-Fi e regra do firewall da bancada. Nao desative o firewall.
5. Se mudar IP/rede, reabra o ticket para gerar o QR com o endereco atual.
6. Pagina aberta mas reconectando: confira tambem a porta 3000 e o servidor ativo.

## 10. Ordem do video

Montagem e sensores validos → duas reservas → QR de DEF escaneado e som ativado → ABC colocado na A-02 → alerta de DEF e nova vaga → DEF na nova vaga → retirada dos alvos → vacancia de 120 s → liberacao → historico e backup.

Se cortar a espera na edicao, indique o corte e mostre os horarios. Mantenha senhas fora do enquadramento. O celular pode filmar a bancada sem disputar a webcam usada pelo OCR.
