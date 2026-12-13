# Integração hardware ↔ software — protótipo de três vagas

O procedimento completo de preparação, com uma única webcam e carrinhos, está em [PROTOTIPO_FINAL.md](PROTOTIPO_FINAL.md). Este documento resume as conexões e os contratos vigentes de 8 de dezembro de 2026.

## Ligações por vaga

| ESP32 | Sensor / circuito |
| --- | --- |
| GPIO 5 | TRIG |
| GPIO 18 | ECHO após adequação de nível |
| GND | GND comum ao sensor e ao divisor |
| Alimentação | Conforme o modelo/revisão do sensor; confirmar antes de energizar |

Para ECHO de 5 V, o divisor de referência é ECHO → 1 kΩ → GPIO 18 → 2 kΩ → GND. Não aplicar 5 V diretamente ao GPIO. Os mesmos GPIO são usados em placas diferentes. Confirmar o modelo e os nomes dos pinos dos sensores; a referência JSN-SR04T do artigo não identifica automaticamente as unidades adquiridas.

Firmware em `sensors/esp32/smart_parking/smart_parking.ino`. Copiar `config.example.h` para `config.h`, configurar Wi-Fi 2,4 GHz, IP do servidor e credenciais MQTT e gravar um `SP_SPOT` distinto em cada placa: A-01, A-02 e A-03. Cada ESP32 precisa de alimentação. A webcam se conecta ao notebook, não ao ESP32.

## Presença por MQTT

Servidor na porta 1883. Tópico: `parking/A/A-02`.

```json
{"deviceId":"esp32-A-02","status":"occupied","valid":true,"distanceCm":35.4,"uptimeMs":54000,"rssi":-55,"seq":12}
```

O servidor valida setor, vaga, dispositivo e formato. `occupied` e `vacant` exigem distância válida. `error` informa falha de eco; `offline` informa desconexão. Não interpretar ausência de eco como vaga vazia. O firmware filtra cinco leituras concordantes e publica mudanças e heartbeat a cada 15 s. Sem mensagem recente por 45 s, a vaga fica indisponível; confirmações e vacância são suspensas. A retomada exige mensagem ao vivo e intervalo completo.

## Identidade por HTTP

`POST /api/lpr`, cabeçalho `x-hardware-key`, corpo `{"placa":"ABC1D23","local":"A-02"}`. `local=entrada` emite/recupera um ticket ativo; uma vaga registra a identidade, sem criar presença. O leitor envia duas leituras iguais consecutivas e comunica sua condição a `/api/hardware/camera`.

Com uma câmera fixa na A-02, cadastrar as placas na entrada e identificar o ocupante da A-02. Nas outras vagas, a presença usa o vínculo com a reserva sem comprovar identidade. O modo opcional de regiões precisa de enquadramento fixo e legibilidade; áreas sobrepostas são rejeitadas. Não mover a câmera depois de configurar regiões.

## Processamento, dados e interfaces

NestJS decide os estados e a alocação; SQLite grava tickets, vagas, fila, eventos e telemetria, permitindo recuperar o estado após reinício. Socket.IO atualiza painel e app; HTTP atende entrada, leitor e diagnóstico. `/hardware` mostra dados recebidos e cria backup. O banco físico permanece no disco local do notebook fora da pasta de versão do pacote.

O modo físico usa três vagas e desativa geração manual de leituras, reset e simulações. O modo separado de demonstração usa 36 vagas e outro banco. Não há acionamento de barreira, impressão física nem rastreamento de veículos por GPS.

## Ensaios necessários

Confirmar pinagem/revisão e divisor; medir alvo presente e vazio dentro da faixa útil; conferir alimentação e interferência; gravar e ensaiar cada ESP32; verificar a webcam com os cartões; conferir a rede entre notebook, placas e celular. Um carrinho pequeno pode exigir alvo plano maior. Vaga vazia precisa gerar eco de fundo válido. Resultados de testes de software não comprovam esses ensaios físicos.
