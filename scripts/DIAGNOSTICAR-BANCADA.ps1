$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
Write-Host 'SMART PARKING - DIAGNOSTICO DA BANCADA'
Write-Host "Projeto: $ProjectRoot"
Write-Host "Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
foreach ($file in @('pacote\SMART-PARKING-PORTATIL.zip','pacote\SMART-PARKING-PORTATIL.zip.sha256')) {
    Write-Host "$file : $(Test-Path -LiteralPath (Join-Path $ProjectRoot $file))"
}
$pythonLocal = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\python\Scripts\python.exe'
if (Test-Path -LiteralPath $pythonLocal) {
    Write-Host "Python do leitor: $pythonLocal"
} else {
    Write-Host 'PENDENTE: ambiente Python do leitor ausente. Execute scripts\PREPARAR-CAMERA.ps1 com Python compativel instalado.' -ForegroundColor Yellow
}
$esp32Core = Join-Path $env:LOCALAPPDATA 'Arduino15\packages\esp32\hardware\esp32'
if (-not (Test-Path -LiteralPath $esp32Core)) {
    Write-Host 'PENDENTE: core ESP32 nao encontrado no perfil padrao do Arduino. Confira scripts\PREPARAR-ESP32.ps1 antes de gravar.' -ForegroundColor Yellow
}
try {
    Get-NetIPConfiguration | Where-Object IPv4DefaultGateway | ForEach-Object {
        Write-Host "Notebook: $($_.InterfaceAlias) / $($_.IPv4Address.IPAddress)"
    }
    Get-NetConnectionProfile | ForEach-Object { Write-Host "Perfil da rede $($_.InterfaceAlias): $($_.NetworkCategory)" }
} catch { Write-Host 'Nao foi possivel consultar a rede. Use ipconfig.' }
try {
    $ports = @(Get-CimInstance Win32_SerialPort)
    foreach ($port in $ports) { Write-Host "Porta: $($port.DeviceID) - $($port.Name)" }
    if (-not ($ports | Where-Object { $_.Name -notmatch 'Bluetooth' })) {
        Write-Host 'Nenhum ESP32 identificado por USB. Confira cabo DE DADOS e Gerenciador de Dispositivos.' -ForegroundColor Yellow
    }
} catch { Write-Host 'Consulte as portas no Gerenciador de Dispositivos.' }
try {
    $settings = Get-Content (Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\config.json') -Raw | ConvertFrom-Json
    $mainConfig = Join-Path $ProjectRoot 'sensors\esp32\smart_parking\config.h'
    if (Test-Path -LiteralPath $mainConfig) {
        $cpp = [IO.File]::ReadAllText($mainConfig)
        foreach ($mapping in @(@('SP_MQTT_HOST','MQTT_HOST'),@('SP_MQTT_USER','MQTT_USERNAME'),@('SP_MQTT_PASSWORD','MQTT_PASSWORD'))) {
            $match = [regex]::Match($cpp, '(?m)^\s*#define\s+' + $mapping[0] + '\s+"((?:\\.|[^"\\])*)"')
            $actual = if ($match.Success) { $match.Groups[1].Value.Replace('\"','"').Replace('\\','\') } else { $null }
            if ($actual -cne [string]$settings.($mapping[1])) {
                Write-Host "PENDENTE: $($mapping[0]) do config.h difere da configuracao desta maquina. Reconfigure e grave a placa; nenhum segredo foi exibido." -ForegroundColor Yellow
            }
        }
    }
    $hardware = Invoke-RestMethod 'http://localhost:3000/api/hardware' -Headers @{'x-hardware-key'=$settings.HARDWARE_API_KEY} -TimeoutSec 5
    Write-Host "Servidor: $($hardware.mode) / $($hardware.database)"
    Write-Host "Confirmacao: $($hardware.occupancyConfirmSeconds)s / vacancia: $($hardware.vacancyConfirmSeconds)s"
    foreach ($s in $hardware.sensors) { Write-Host "Sensor $($s.spotId): pronto=$($s.ready) online=$($s.online) valido=$($s.valid) erro=$($s.error)" }
    foreach ($c in $hardware.cameras) { Write-Host "Camera $($c.local): online=$($c.online)" }
} catch { Write-Host 'Servidor indisponivel: inicie a opcao 1 do menu.' -ForegroundColor Yellow }
Write-Host 'Camera online indica captura e comunicacao; a leitura correta da placa exige ensaio real.'
Write-Host 'Guia: documentacao\guias\FLUXO_COMPLETO_BANCADA.md'
