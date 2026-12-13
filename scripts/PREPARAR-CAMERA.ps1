param([string]$PythonExe = '')
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$cameraPython = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\python\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $cameraPython)) {
    $folder = Split-Path (Split-Path $cameraPython -Parent) -Parent
    if ($PythonExe) { & $PythonExe -m venv $folder }
    else { & py -3.11 -m venv $folder }
    if ($LASTEXITCODE -ne 0) { throw 'Instale Python 3.11 x64 ou informe -PythonExe com uma instalação compatível.' }
}
& $cameraPython -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar pip.' }
& $cameraPython -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar PyTorch CPU; conferir versão do Python e acesso à internet.' }
& $cameraPython -m pip install -r (Join-Path $ProjectRoot 'sensors\lpr\requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependências do leitor.' }
# EasyOCR declara OpenCV headless; a seleção visual das regiões precisa da variante GUI.
# A alteração é restrita ao ambiente virtual exclusivo do protótipo.
& $cameraPython -m pip uninstall -y opencv-python-headless opencv-python
& $cameraPython -m pip install opencv-python
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar OpenCV com interface gráfica.' }
& (Join-Path $PSScriptRoot 'PREPARAR-MODELOS.ps1')
Write-Host 'Preparação concluída. Execute INICIAR-CAMERA.ps1 com o protótipo ativo.'
