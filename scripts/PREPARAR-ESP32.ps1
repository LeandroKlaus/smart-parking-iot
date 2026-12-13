$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$cli = Join-Path $ProjectRoot '.setup\arduino-cli\arduino-cli.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Arduino CLI nao encontrado em .setup\arduino-cli.' }
$cores = & $cli core list
if ($LASTEXITCODE -ne 0) { throw 'Falha ao consultar cores instalados.' }
if (-not ($cores -match '^esp32:esp32\s')) {
    & $cli core update-index --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar indices.' }
    & $cli core install esp32:esp32@2.0.17 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar ESP32.' }
} else { Write-Host 'Core Espressif existente preservado.' }
$libraries = & $cli lib list
if ($LASTEXITCODE -ne 0) { throw 'Falha ao consultar bibliotecas.' }
if (-not ($libraries -match '^PubSubClient\s')) {
    & $cli lib install PubSubClient
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar PubSubClient.' }
}
& (Join-Path $PSScriptRoot 'VERIFICAR-FIRMWARE.ps1')
Write-Host 'Ferramentas preparadas e sketch compilado. Nenhuma placa foi gravada.'
