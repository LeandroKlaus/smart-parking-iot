param(
    [Parameter(Mandatory=$true)][ValidateSet('A-01','A-02','A-03')][string]$Vaga,
    [string]$Porta,
    [switch]$Gravar,
    [switch]$SomenteDetectarPorta
)
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$cli = Join-Path $ProjectRoot '.setup\arduino-cli\arduino-cli.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Arduino CLI ainda nao esta preparado.' }
if (($Gravar -or $SomenteDetectarPorta) -and -not $Porta) {
    $portJson = & $cli board list --format json
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel consultar as portas USB.' }
    $portInfo = ($portJson -join "`n") | ConvertFrom-Json
    $usbPorts = @($portInfo.detected_ports | Where-Object {
        $_.port.protocol -eq 'serial' -and $_.port.address -match '^COM[0-9]+$' -and
        $_.port.properties.vid -match '^(0x)?(10c4|1a86|303a|0403)$'
    })
    if ($usbPorts.Count -eq 0) { throw 'ESP32 USB nao encontrado. Conecte uma placa com cabo de dados e confira o driver.' }
    if ($usbPorts.Count -gt 1) { throw 'Mais de uma placa USB detectada. Deixe somente a placa que deseja gravar conectada ao computador; as outras podem continuar alimentadas por carregadores.' }
    $Porta = $usbPorts[0].port.address
}
if ($Gravar -or $SomenteDetectarPorta) {
    if ($Porta -notmatch '^COM[0-9]+$') { throw 'Porta serial invalida.' }
    Write-Host "Porta selecionada: $Porta | vaga a gravar: $Vaga"
}
if ($SomenteDetectarPorta) { return }
$sketchFolder = Join-Path $env:LOCALAPPDATA "SmartParkingPrototipo\firmware\$Vaga\smart_parking"
if (-not (Test-Path -LiteralPath (Join-Path $sketchFolder 'config.h'))) { throw 'Execute CONFIGURAR-PLACAS.cmd primeiro.' }
$buildFolder = Join-Path $env:TEMP ('SPUpload-' + [guid]::NewGuid().ToString('N'))
& $cli compile --fqbn esp32:esp32:esp32 --jobs 2 --build-path $buildFolder $sketchFolder
if ($LASTEXITCODE -ne 0) { throw 'Falha na compilacao. A placa nao foi gravada.' }
if ($Gravar) {
    & $cli upload --fqbn esp32:esp32:esp32 --input-dir $buildFolder --port $Porta --upload-property upload.speed=115200 $sketchFolder
    if ($LASTEXITCODE -ne 0) { throw 'Falha na gravacao. Feche o Monitor Serial/Arduino IDE e tente novamente. Se parar em Connecting, segure BOOT ate comecar a gravar.' }
    Write-Host "Gravacao concluida: $Vaga. A placa usara Wi-Fi e MQTT configurados; nao depende do Arduino IDE para funcionar."
} else { Write-Host 'Compilacao concluida. Para gravar use a opcao G do INICIAR.cmd ou -Gravar; a porta USB sera detectada automaticamente.' }
