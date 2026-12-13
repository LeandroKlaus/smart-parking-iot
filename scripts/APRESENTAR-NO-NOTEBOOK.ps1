param(
    [switch]$NaoAbrirNavegador,
    [ValidateSet("demo", "hardware")][string]$Modo = "demo",
    [string]$EnderecoNotebook = "",
    [int]$PortaApi = 3000,
    [int]$PortaSite = 3001,
    [int]$PortaMqtt = 1883
)
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitOperatingSystem) { throw 'Este pacote requer Windows de 64 bits.' }
$archive = Join-Path $ProjectRoot 'pacote\SMART-PARKING-PORTATIL.zip'
$checksumFile = "$archive.sha256"
if (-not (Test-Path -LiteralPath $archive) -or -not (Test-Path -LiteralPath $checksumFile)) {
    throw "Pacote incompleto em $ProjectRoot. Sao necessarios: $archive e $checksumFile. Copie a pasta pacote COMPLETA de uma copia verificada do projeto. Neste notebook existe outra copia em %LOCALAPPDATA%\SmartParkingPrototipo\projeto. Consulte documentacao\guias\FLUXO_COMPLETO_BANCADA.md."
}
Write-Host 'Conferindo o pacote portatil...'
$checksum = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
if ($checksum -ne (Get-Content -LiteralPath $checksumFile -Raw).Trim()) {
    throw 'O ZIP está incompleto ou diferente do pacote preparado. Copie novamente antes de apresentar.'
}
$localBase = Join-Path $env:LOCALAPPDATA 'SPDemo'
$runtimeRoot = Join-Path $localBase $($checksum.Substring(0, 12) + "-" + $Modo)
if (-not (Test-Path -LiteralPath (Join-Path $runtimeRoot 'PACOTE-PRONTO.txt'))) {
    if (Test-Path -LiteralPath $runtimeRoot) {
        $runtimeRoot = "$runtimeRoot-$([guid]::NewGuid().ToString('N').Substring(0, 6))"
    }
    New-Item -ItemType Directory -Force -Path $runtimeRoot | Out-Null
    Write-Host 'Extraindo para o disco local. Aguarde; não retire o pendrive...'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($archive, $runtimeRoot)
    'Extração concluída.' | Set-Content -LiteralPath (Join-Path $runtimeRoot 'PACOTE-PRONTO.txt')
}
$nodeExe = Join-Path $runtimeRoot 'runtime/node.exe'
# Sincronizar os slides externos permite ajustes de apresentação sem reinstalar
# ou copiar novamente o pacote de dependências.
foreach ($presentationFile in @('apresentacao.html', 'APRESENTACAO.md')) {
    $presentationSource = Join-Path (Join-Path $ProjectRoot 'apresentacao') $presentationFile
    if (Test-Path -LiteralPath $presentationSource) {
        Copy-Item -LiteralPath $presentationSource -Destination (Join-Path $runtimeRoot $presentationFile) -Force
    }
}
$logRoot = Join-Path $runtimeRoot 'logs'
New-Item -ItemType Directory -Force -Path $logRoot | Out-Null
$apiUrl = "http://localhost:$PortaApi/api/config"
$siteUrl = if ($Modo -eq "hardware") { "http://localhost:$PortaSite" } else { "http://localhost:$PortaSite/demo" }
$launcherSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession

function Test-Ready([string]$Url) {
    try { return (Invoke-WebRequest -Uri $Url -UseBasicParsing -WebSession $launcherSession -Headers @{'x-operator-key'=$env:OPERATOR_KEY} -TimeoutSec 3).StatusCode -eq 200 }
    catch { return $false }
}
function Wait-Ready([string]$Url, $ServiceProcess) {
    for ($attempt = 0; $attempt -lt 100; $attempt++) {
        if (Test-Ready $Url) { return }
        if ($ServiceProcess.HasExited) { throw "O serviço encerrou. Consulte os logs em $logRoot." }
        Start-Sleep -Seconds 2
    }
    throw "O serviço não respondeu em $Url. Consulte os logs em $logRoot."
}

& $nodeExe --version
if ($LASTEXITCODE -ne 0) { throw 'O Node incluído no pacote não pôde ser executado neste Windows.' }
$env:PORT = "$PortaApi"
$env:MQTT_PORT = "$PortaMqtt"
$env:APP_MODE = $Modo
$env:HARDWARE_SPOTS = 'A-01,A-02,A-03'
$env:OCCUPANCY_CONFIRM_SECONDS = '10'
$env:DEBOUNCE_SECONDS = if ($Modo -eq 'hardware') { '120' } else { '15' }
$dataBase = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo'
New-Item -ItemType Directory -Force -Path $dataBase | Out-Null
$env:DB_FILE = Join-Path $dataBase "smartparking-$Modo.db"
$env:BACKUP_DIR = Join-Path $dataBase 'backups'
$env:SENSOR_TIMEOUT_SECONDS = '45'
$env:RESERVATION_SECONDS = '120'
$settingsFile = Join-Path $dataBase 'config.json'
if (-not (Test-Path -LiteralPath $settingsFile)) {
    @{ MQTT_USERNAME='smartparking'; MQTT_PASSWORD=[guid]::NewGuid().ToString('N'); HARDWARE_API_KEY=[guid]::NewGuid().ToString('N') } |
        ConvertTo-Json | Set-Content -LiteralPath $settingsFile -Encoding UTF8
}
if ($Modo -eq 'hardware') {
    & (Join-Path $PSScriptRoot 'ATUALIZAR-CONFIGURACAO.ps1') -HostNotebook $EnderecoNotebook -PortaMqtt $PortaMqtt -PortaApi $PortaApi -PortaSite $PortaSite
}
$settings = Get-Content -LiteralPath $settingsFile -Raw | ConvertFrom-Json
if (-not $settings.OPERATOR_KEY) {
    Copy-Item -LiteralPath $settingsFile -Destination ($settingsFile + '.antes-acesso-' + (Get-Date -Format yyyyMMdd-HHmmssfff) + '.bak')
    $settings | Add-Member -NotePropertyName OPERATOR_KEY -NotePropertyValue ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
    $settings | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $settingsFile -Encoding UTF8
}
$env:OPERATOR_KEY = $settings.OPERATOR_KEY
$env:SERVER_API_URL = "http://localhost:$PortaApi"
if ($Modo -eq 'hardware') {
    $settingsFile = Join-Path $dataBase 'config.json'
    if (-not (Test-Path -LiteralPath $settingsFile)) {
        @{ MQTT_USERNAME = 'smartparking'; MQTT_PASSWORD = [guid]::NewGuid().ToString('N'); HARDWARE_API_KEY = [guid]::NewGuid().ToString('N') } |
            ConvertTo-Json | Set-Content -LiteralPath $settingsFile -Encoding UTF8
    }
    $settings = Get-Content -LiteralPath $settingsFile -Raw | ConvertFrom-Json
    if (-not $settings.MQTT_USERNAME -or -not $settings.MQTT_PASSWORD -or -not $settings.HARDWARE_API_KEY) { throw 'Complete as credenciais em config.json.' }
    $env:MQTT_USERNAME = $settings.MQTT_USERNAME
    $env:MQTT_PASSWORD = $settings.MQTT_PASSWORD
    $env:HARDWARE_API_KEY = $settings.HARDWARE_API_KEY
    Write-Host "Credenciais para firmware e câmera: $settingsFile"
    Write-Host "Banco permanente: $env:DB_FILE"
} else {
    $env:MQTT_USERNAME = ''
    $env:MQTT_PASSWORD = ''
    $env:HARDWARE_API_KEY = ''
}
$env:NEXT_PUBLIC_API_URL = "http://localhost:$PortaApi"
$env:NEXT_TELEMETRY_DISABLED = '1'

# Ao trocar o ZIP, substituir apenas instâncias de versões deste pacote.
# Outros serviços ou instalações de Node não são encerrados.
$oldRoots = @()
foreach ($connection in @(Get-NetTCPConnection -State Listen -LocalPort $PortaApi,$PortaSite,$PortaMqtt -ErrorAction SilentlyContinue)) {
    $existingProcess = Get-Process -Id $connection.OwningProcess -ErrorAction SilentlyContinue
    $existingExe = if ($existingProcess) { $existingProcess.Path } else { $null }
    if ($existingExe -and $existingExe.StartsWith("$localBase\", [System.StringComparison]::OrdinalIgnoreCase) -and $existingExe -ne $nodeExe) {
        $oldRoots += Split-Path (Split-Path $existingExe -Parent) -Parent
    }
}
foreach ($oldRoot in @($oldRoots | Select-Object -Unique)) {
    Write-Host 'Atualizando a versão anterior da demonstração...'
    foreach ($oldPidName in @('frontend.pid','backend.pid')) {
        $oldPidFile = Join-Path $oldRoot "logs\$oldPidName"
        if (Test-Path -LiteralPath $oldPidFile) {
            $oldProcessId = [int](Get-Content -LiteralPath $oldPidFile)
            $oldProcess = Get-Process -Id $oldProcessId -ErrorAction SilentlyContinue
            if ($oldProcess -and $oldProcess.Path -eq (Join-Path $oldRoot 'runtime/node.exe')) {
                & "$env:SystemRoot\System32\taskkill.exe" /PID $oldProcessId /T /F | Out-Null
            }
        }
    }
}

if (-not (Test-Ready $apiUrl)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $PortaApi,$PortaMqtt -ErrorAction SilentlyContinue) {
        throw "Porta $PortaApi ou $PortaMqtt ocupada por outro processo. Feche a instância antiga antes de tentar novamente."
    }
    Write-Host "Iniciando servidor no modo $Modo..."
    $backendProcess = Start-Process -FilePath $nodeExe -ArgumentList 'dist/main.js' -WorkingDirectory (Join-Path $runtimeRoot 'backend') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'backend.log') -RedirectStandardError (Join-Path $logRoot 'backend-error.log') -PassThru
    $backendProcess.Id | Set-Content -LiteralPath (Join-Path $logRoot 'backend.pid')
    Wait-Ready $apiUrl $backendProcess
}
$liveConfig = Invoke-RestMethod -Uri $apiUrl -Headers @{'x-operator-key'=$env:OPERATOR_KEY} -TimeoutSec 5
if ($liveConfig.mode -ne $Modo) { throw 'Já existe outra operação nessas portas. Encerre-a ou escolha outras portas.' }
if (-not (Test-Ready $siteUrl)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $PortaSite -ErrorAction SilentlyContinue) {
        throw "Porta $PortaSite ocupada. Feche a instância antiga antes de tentar novamente."
    }
    Write-Host 'Iniciando as telas. A primeira abertura pode demorar um pouco...'
    $frontendCommand = if ($PortaApi -eq 3000 -and (Test-Path -LiteralPath (Join-Path $runtimeRoot 'frontend/.next/BUILD_ID'))) { 'start' } else { 'dev' }
    $frontendProcess = Start-Process -FilePath $nodeExe -ArgumentList "node_modules/next/dist/bin/next $frontendCommand -p $PortaSite -H 0.0.0.0" -WorkingDirectory (Join-Path $runtimeRoot 'frontend') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'frontend.log') -RedirectStandardError (Join-Path $logRoot 'frontend-error.log') -PassThru
    $frontendProcess.Id | Set-Content -LiteralPath (Join-Path $logRoot 'frontend.pid')
    Wait-Ready $siteUrl $frontendProcess
}
Write-Host ''
Write-Host "PRONTO: $siteUrl" -ForegroundColor Green
if ($Modo -eq 'demo') { Write-Host 'Clique em Iniciar demonstração.' }
else { Write-Host 'Conecte os ESP32 e confira os dispositivos no diagnóstico.' }
Write-Host "Slides: $(Join-Path $runtimeRoot 'apresentacao.html')"
Write-Host "Logs: $logRoot"
Write-Host "Banco: $env:DB_FILE"
Write-Host 'Pode fechar esta janela: os serviços continuam ativos até desligar o notebook.'
if (-not $NaoAbrirNavegador) { Start-Process $siteUrl }

if ($Modo -eq 'hardware') {
    if (-not $EnderecoNotebook) {
        $ipConfig = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } | Select-Object -First 1
        $EnderecoNotebook = if ($ipConfig) { $ipConfig.IPv4Address.IPAddress | Select-Object -First 1 } else { 'IP_DO_NOTEBOOK' }
    }
    Write-Host "ESP32: configure o broker em $EnderecoNotebook, porta $PortaMqtt."
    Write-Host "Celular na mesma rede: http://${EnderecoNotebook}:$PortaSite/app"
    Write-Host "Diagnóstico: http://localhost:$PortaSite/hardware"
    Write-Host "Ticket, QR Code e alerta: http://localhost:$PortaSite/roteiro"
    Write-Host 'Inicie o leitor de placas separadamente com INICIAR-CAMERA.ps1.'
}
