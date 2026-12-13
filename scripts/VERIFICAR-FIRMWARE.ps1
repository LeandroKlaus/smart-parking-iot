$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$cli = Join-Path $ProjectRoot '.setup\arduino-cli\arduino-cli.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Arduino CLI ainda nao esta instalado.' }
# Sem config.h local, __has_include pode encontrar um config.h do SDK.
# Validar uma copia isolada, com o exemplo explicitamente nomeado config.h.
# Esta pasta nao e usada por GRAVAR-ESP32.ps1 e nao contem senhas reais.
$checkRoot = Join-Path $env:TEMP ('SPFirmwareCheck-' + [guid]::NewGuid().ToString('N'))
$checkSketch = Join-Path $checkRoot 'smart_parking'
New-Item -ItemType Directory -Force -Path $checkSketch | Out-Null
$sourceSketch = Join-Path $ProjectRoot 'sensors\esp32\smart_parking'
Copy-Item -LiteralPath (Join-Path $sourceSketch 'smart_parking.ino') -Destination (Join-Path $checkSketch 'smart_parking.ino')
Copy-Item -LiteralPath (Join-Path $sourceSketch 'config.example.h') -Destination (Join-Path $checkSketch 'config.h')
& $cli compile --fqbn esp32:esp32:esp32 --build-path (Join-Path $checkRoot 'build') $checkSketch
if ($LASTEXITCODE -ne 0) { throw 'Falha na compilacao isolada do firmware.' }
Write-Host 'Firmware compilado com configuracao de exemplo isolada. Nenhuma placa foi gravada.'
