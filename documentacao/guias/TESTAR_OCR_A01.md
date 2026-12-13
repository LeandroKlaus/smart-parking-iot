# Testar somente a camera da A-01

1. Inicie o prototipo fisico pela opcao 1. Deixe o sensor da A-01 com leitura valida.
2. Feche o leitor de varias cameras com ESC antes de abrir outro leitor. Uma webcam deve ser aberta por somente um leitor.
3. Abra INICIAR.cmd e escolha **T**, ou abra `atalhos\CAMERA-A01.cmd`. Essa configuracao usa somente a camera 0 associada a A-01 e nao tenta abrir A-02.
4. Aguarde aparecer OCR pronto. O video deve continuar fluido durante o carregamento e durante a leitura. A tela mostra FPS de captura, tempo de OCR e candidata reconhecida. O terminal mostra texto bruto, confianca e eventual descarte.
5. Posicione a placa inteira, parada, aproximadamente horizontal e com boa iluminacao. Deixe margem em todos os lados, sem dedos sobre os caracteres. Para a demonstracao, prefira os cartoes impressos de `apresentacao\PLACAS-PROTOTIPO.html`: letras desenhadas a mao podem nao ser reconhecidas com confianca pelo modelo OCR.
6. Antes de emitir ticket, confira se a candidata ABC1D23 aparece repetidamente. A confirmacao exige duas leituras iguais, mantendo o filtro de confianca 0,3. Uma placa diferente ou apenas parecida nao deve ser aceita como a placa esperada.
7. Retire o alvo do sensor ate a vaga ficar livre e disponivel; emita um novo ticket para a placa exata. O prazo de 2 minutos inicia na emissao, nao quando o leitor acaba de carregar.
8. Apresente o alvo de presenca ao sensor e a placa a camera A-01. O terminal deve mostrar `[LPR] A-01 ... Placa registrada ...`. No painel, confirme sensor e camera online. Aguarde a confirmacao de estacionamento e confira o ticket pelo QR.

Se o ticket anterior expirou durante o diagnostico, emita outro quando a vaga estiver disponivel. Um ticket expirado nao volta a ficar ativo por uma leitura tardia.

Captura recente continua exigindo frames com menos de 2 segundos. O resultado OCR agora pode levar ate 8 segundos para ser concluido e enviado; resultados mais antigos, cameras sem captura recente e resultados anteriores a uma reconexao sao bloqueados. Isso evita descartar toda leitura somente porque a inferencia na CPU leva mais de 2 segundos. Captura, OCR e HTTP seguem separados.

O modo de diagnostico sobrescreve somente a ultima imagem e a ultima leitura em `%LOCALAPPDATA%\SmartParkingPrototipo\diagnostico-ocr`; nao cria historico de video. Esses arquivos podem conter a imagem da camera e ficam locais.

`OCR sem placa valida` significa que o texto nao foi detectado, ficou abaixo da confianca minima ou nao formou uma placa de sete caracteres valida. Consulte textos/confianca no terminal. `[LPR] Falha no envio` indica um problema posterior, de comunicacao com o servidor. Camera online comprova captura/comunicacao, mas nao comprova reconhecimento de uma placa.

Com apenas o sensor A-01, as vagas sem sensor valido continuam indisponiveis. O teste A-01 nao precisa que a A-02 esteja conectada.
