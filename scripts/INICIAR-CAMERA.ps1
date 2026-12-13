param(
    [string]$Local = 'A-02',
    [int]$Camera = -1,
    [string]$Regioes = '',
    [switch]$ConfigurarRegioes,
    [switch]$Multiplas,
    [switch]$ConfigurarCameras,
    [string]$ArquivoCameras = '',
    [switch]$SomenteVideo,
    [switch]$DiagnosticoOCR,
    [ValidateRange(1,7680)][int]$Largura = 640,
    [ValidateRange(1,4320)][int]$Altura = 480,
    [ValidateRange(1,120)][int]$Fps = 30
)
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
# O cmd.exe preserva aspas simples recebidas de comandos copiados do PowerShell.
$Local = $Local.Trim().Trim([char]39, [char]34).Trim()
if ($Local -ne 'entrada' -and $Local -notmatch '^[ABC]-(0[1-9]|1[0-2])$') {
    throw 'Local invalido. Use -Local A-02 (sem aspas simples), outra vaga valida ou entrada.'
}
$dataBase = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo'
$settingsFile = Join-Path $dataBase 'config.json'
if (Test-Path -LiteralPath $settingsFile) {
    $settings = Get-Content -LiteralPath $settingsFile -Raw | ConvertFrom-Json
    $env:HARDWARE_API_KEY = $settings.HARDWARE_API_KEY
}
$pythonExe = Join-Path $dataBase 'python\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) {
    throw 'Prepare o Python conforme PROTOTIPO_FINAL.md. O leitor depende de OpenCV/EasyOCR e dos modelos locais.'
}
if (-not $ConfigurarRegioes -and -not $SomenteVideo) {
    try { $health = Invoke-RestMethod 'http://localhost:3000/api/config' -Headers @{'x-hardware-key'=$env:HARDWARE_API_KEY} -TimeoutSec 5 }
    catch { throw 'Inicie primeiro o prototipo fisico (opcao 1 do menu). O servidor nao respondeu na porta 3000.' }
    if ($health.mode -ne 'hardware') { throw 'O servidor esta em simulacao. Encerre a simulacao e inicie o prototipo fisico.' }
}
if ($Multiplas -or $ConfigurarCameras -or $ArquivoCameras) {
    if ($ConfigurarRegioes -or $Regioes -or $Camera -ge 0) { throw 'No modo multiplas, configure cameras e regioes no arquivo JSON.' }
    if (-not $ArquivoCameras) { $ArquivoCameras = Join-Path $dataBase 'cameras.json' }
    if ($ConfigurarCameras -or -not (Test-Path -LiteralPath $ArquivoCameras)) {
        if ($ArquivoCameras -ne (Join-Path $dataBase 'cameras.json')) { throw 'Arquivo nao encontrado. Crie o JSON indicado ou use -ConfigurarCameras sem caminho personalizado.' }
        & $pythonExe (Join-Path $ProjectRoot 'ferramentas\selecionar_camera.py') --multiplas
        if ($LASTEXITCODE -ne 0) { throw 'Selecao cancelada. Nenhum leitor foi iniciado.' }
    }
    $multiArguments = @((Join-Path $ProjectRoot 'sensors\lpr\lpr_camera.py'), '--cameras', $ArquivoCameras, '--show', '--width', "$Largura", '--height', "$Altura", '--fps', "$Fps")
    if ($SomenteVideo) { $multiArguments += '--preview-only' }
    if ($DiagnosticoOCR) { $multiArguments += @('--debug-ocr','--diagnostic-dir',(Join-Path $dataBase 'diagnostico-ocr')) }
    & $pythonExe @multiArguments
    if ($LASTEXITCODE -ne 0) { throw 'O leitor multicamera encerrou com erro. Confira as mensagens acima.' }
    exit 0
}
if ($SomenteVideo) { throw 'Use -Multiplas junto de -SomenteVideo.' }
if ($Camera -lt 0) {
    & $pythonExe (Join-Path $ProjectRoot 'ferramentas\selecionar_camera.py')
    if ($LASTEXITCODE -ne 0) { throw 'Selecao cancelada. Nenhum leitor OCR foi iniciado.' }
    $Camera = [int](Get-Content (Join-Path $dataBase 'camera.json') -Raw | ConvertFrom-Json).index
}
Write-Host "Camera $Camera associada a $Local. Aguarde o OCR carregar. ESC na imagem encerra o leitor."
$arguments = @((Join-Path $ProjectRoot 'sensors\lpr\lpr_camera.py'), '--camera', "$Camera", '--show')
if ($ConfigurarRegioes) {
    if (-not $Regioes) { $Regioes = Join-Path $dataBase 'regioes.json' }
    $arguments += @('--configure-regions', $Regioes)
} elseif ($Regioes) { $arguments += @('--regions', $Regioes) }
else { $arguments += @('--local', $Local) }
& $pythonExe @arguments
if ($LASTEXITCODE -ne 0) { throw 'O leitor foi encerrado com erro. Confira as mensagens acima.' }
