# Visualizar e reconhecer placas em varias cameras

O leitor agora tem um modo multicamera, com uma janela para cada dispositivo USB. Cada camera tem captura independente; o OCR e a comunicacao com o servidor ficam fora da exibicao. As imagens antigas sao substituidas pela mais recente, sem formar uma fila que atrase o video.

O modo de uma camera continua disponivel pela opcao **4** do menu, preservando o funcionamento anterior. Antes de usar o modo multicamera, encerre o leitor de uma camera com ESC para liberar o dispositivo.

## 1. Escolher as cameras pela imagem

1. Conecte as webcams USB. Feche outros programas que as estejam usando.
2. Abra `INICIAR.cmd` e escolha **C — Escolher cameras e pontos**. Tambem pode abrir `atalhos/CONFIGURAR-CAMERAS.cmd`.
3. Na janela da imagem: **S** seleciona aquela camera, **N** passa para a proxima, **F** conclui e **ESC** cancela.
4. Depois de S, volte ao terminal e informe qual ponto aquela camera observa: `entrada`, `A-01`, `A-02` ou `A-03`.
5. Repita para as outras cameras. Cada ponto aceita apenas uma camera e cada dispositivo e aberto uma unica vez.
6. Depois do ultimo indice, ou ao pressionar F, a configuracao e salva. Sera aberta uma janela por camera para conferir o conjunto, ainda sem OCR ou envio ao servidor.
7. Pressione ESC em uma das imagens para encerrar a previa de todas.

Os indices 0 e 1 observados neste notebook incluem a camera interna e a Brio. Escolha pela imagem: o numero pode mudar ao trocar a porta USB. A selecao verifica inicialmente os indices 0 a 3; para procurar mais dispositivos, use o comando da secao 5.

A configuracao fica em `%LOCALAPPDATA%\SmartParkingPrototipo\cameras.json`. Ao reconfigurar, uma copia do arquivo anterior e preservada com extensao `.bak`.

## 2. Iniciar reconhecimento em todas

1. No menu, escolha **1** para iniciar o prototipo fisico.
2. Escolha **M — Iniciar varias cameras** ou abra `atalhos/CAMERAS-MULTIPLAS.cmd`.
3. O leitor usa a configuracao salva. Se nao existir, abre a selecao primeiro.
4. As janelas aparecem imediatamente, enquanto o unico modelo OCR carrega em segundo plano.
5. Confira os pontos no titulo e nas marcacoes de cada janela. A placa reconhecida aparece junto ao ponto.
6. Confira tambem `http://localhost:3001/hardware`. Cada ponto configurado informa seu proprio estado de captura.
7. ESC ou fechar uma das janelas encerra o conjunto. Aguarde a mensagem de encerramento antes de abrir outro leitor.

**O ponto `entrada` pode emitir tickets quando reconhece uma placa.** Os pontos de vaga informam a identidade para cruzamento com seus sensores. Configure cada camera para o local que ela realmente observa. Uma camera online comprova captura/comunicacao, mas a placa correta ainda precisa ser conferida no ensaio.

## 3. Fluidez e qualidade

O padrao multicamera e **640x480, solicitando 30 FPS, com MJPEG no Windows**. No ensaio deste notebook, as duas cameras simultaneas atingiram aproximadamente 30 FPS de captura nessa resolucao, sem OCR. O numero na imagem e medido; o driver pode entregar uma taxa diferente da solicitada.

No ensaio de 15 s com OCR real ligado, foram observados aproximadamente **30 e 15 FPS** nas cameras, com sete chamadas OCR e media de 1,41 s por chamada. Esse teste substituiu a comunicacao HTTP para preservar o banco e nao comprova a leitura dos cartoes fisicos. As duas janelas tambem foram abertas e encerradas juntas em teste de previa. A carga do OCR ainda pode afetar a taxa entregue neste hardware; nao e uma garantia de 30 FPS em todas as cameras.

Em 1280x720, a medicao inicial foi de aproximadamente 10 e 5 FPS simultaneos, e 8,8 e 3,9 FPS individuais. Essas medicoes ocorreram em instantes diferentes e nao sao um benchmark controlado; mostram por que 640x480 foi escolhido para iniciar neste computador.

Video e reconhecimento tem frequencias diferentes: o video continua capturando enquanto o modelo alterna entre os pontos. A leitura de cada placa depende da quantidade de cameras, capacidade da CPU, tamanho das letras e luz. O leitor usa um unico modelo com duas threads CPU para reduzir a disputa com captura e exibicao. Nao carrega um modelo completo para cada webcam.

Se a placa ficar pequena, aproxime/enquadre melhor ou configure uma regiao de interesse. Para experimentar 720p:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Multiplas -Largura 1280 -Altura 720 -Fps 30
```

Para voltar ao padrao, execute o atalho multicamera normalmente. Para reduzir apenas a taxa solicitada, use `-Fps 15`. A resolucao maior pode melhorar as letras, mas aumenta a carga e pode reduzir a fluidez. Evite concentrar varias webcams num hub USB sem alimentacao; compare as portas disponiveis se houver falhas de captura.

## 4. Como o programa evita atrasos e misturas

- Cada camera tem sua propria thread de captura e apenas um frame atual em memoria. Uma captura travada nao segura a exibicao das outras.
- O OCR alterna entre os pontos com confirmacao e historico separados. Uma leitura da entrada nunca completa a confirmacao da A-02.
- HTTP roda em outra thread, com no maximo um envio pendente por ponto. Uma resposta lenta do servidor nao trava o OCR nem a imagem.
- Camera sem imagem recente aparece indisponivel e tenta reconectar. Resultados anteriores a uma reconexao ou referentes a imagens com mais de dois segundos nao sao enviados.
- Cada placa exige duas leituras iguais seguidas, por ponto. O intervalo minimo de OCR e 0,7 s; o tempo efetivo aumenta conforme a carga. O intervalo entre envios aceitos da mesma placa no mesmo ponto e de 20 s.

Captura fluida nao garante OCR em tempo real para qualquer numero de webcams. Acrescente cameras gradualmente e confira FPS real, tempo de reconhecimento e legibilidade antes do video da bancada.

## 5. Comandos e configuracao manual

Na pasta do projeto, abra PowerShell pela barra de endereco do Explorador.

Reconfigurar e conferir imagens sem alterar o servidor:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Multiplas -ConfigurarCameras -SomenteVideo
```

Procurar ate oito indices (0 a 7):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\EXECUTAR-PYTHON.ps1 .\ferramentas\selecionar_camera.py --multiplas --max-cameras 8
```

Exemplo do arquivo `cameras.json` — ajuste os indices ao que voce viu nas previas:

```json
{
  "cameras": [
    {"camera": 0, "local": "entrada"},
    {"camera": 1, "local": "A-02"}
  ]
}
```

O arquivo de exemplo do projeto e `sensors/lpr/cameras.example.json`. Ele nao associa dispositivos automaticamente ao seu banco.

Para mais cameras, acrescente objetos com indices e pontos diferentes. Para varios pontos no enquadramento de uma camera, substitua `local` por `regions`, apontando para um JSON de regioes normalizadas, conforme o modo de regioes existente. Caminhos relativos sao resolvidos a partir de `cameras.json`:

```json
{
  "cameras": [
    {"camera": 0, "local": "entrada"},
    {"camera": 1, "regions": "regioes-vagas.json"}
  ]
}
```

Nao repita o mesmo ponto em duas cameras nem sobreponha regioes. Para configurar as regioes de uma camera pelo mouse, encerre os leitores e use, ajustando o indice:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -Camera 1 -ConfigurarRegioes -Regioes "$env:LOCALAPPDATA\SmartParkingPrototipo\regioes-vagas.json"
```

Essa selecao percorre entrada e as tres vagas; confirme apenas as regioes realmente visiveis e pule as demais. Nao associe novamente a entrada se ela ja tiver outra camera no arquivo multicamera.

Para um JSON personalizado:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\INICIAR-CAMERA.ps1 -ArquivoCameras "C:\caminho\cameras.json"
```

Os scripts usam o ambiente Python ja instalado. Nao e necessario instalar outra biblioteca para este recurso.
