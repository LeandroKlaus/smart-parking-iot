$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$python = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\python\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw 'Prepare o ambiente Python primeiro.' }
$downloads = Join-Path $ProjectRoot '.setup\downloads'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null
$modelFolder = Join-Path $env:USERPROFILE '.EasyOCR\model'
New-Item -ItemType Directory -Force -Path $modelFolder | Out-Null
$models = @(
    @{File='craft_mlt_25k.pth'; Archive='craft_mlt_25k.zip'; Hash='2f8227d2def4037cdb3b34389dcf9ec1'; Url='https://github.com/JaidedAI/EasyOCR/releases/download/pre-v1.1.6/craft_mlt_25k.zip'},
    @{File='english_g2.pth'; Archive='english_g2.zip'; Hash='5864788e1821be9e454ec108d61b887d'; Url='https://github.com/JaidedAI/EasyOCR/releases/download/v1.3/english_g2.zip'}
)
foreach ($model in $models) {
    $targetModel = Join-Path $modelFolder $model.File
    if ((Test-Path -LiteralPath $targetModel) -and ((Get-FileHash -LiteralPath $targetModel -Algorithm MD5).Hash -eq $model.Hash)) { continue }
    $archivePath = Join-Path $downloads $model.Archive
    Write-Host "Preparando modelo $($model.File)..."
    & curl.exe -fL -C - --retry 5 --retry-all-errors --retry-delay 3 --connect-timeout 20 -o $archivePath $model.Url
    if ($LASTEXITCODE -ne 0) { throw 'Download incompleto; execute PREPARAR-MODELOS.ps1 novamente para retomar.' }
    Expand-Archive -LiteralPath $archivePath -DestinationPath $modelFolder -Force
    if ((Get-FileHash -LiteralPath $targetModel -Algorithm MD5).Hash -ne $model.Hash) { throw 'Modelo diferente da assinatura esperada pelo EasyOCR 1.7.2.' }
}
& $python -c "import easyocr; easyocr.Reader(['en'], gpu=False, download_enabled=False); print('Modelos locais carregados sem download.')"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao carregar modelos locais.' }
