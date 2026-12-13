param(
    [string]$HostNotebook = '',
    [ValidateRange(1,65535)][int]$PortaMqtt = 1883,
    [ValidateRange(1,65535)][int]$PortaApi = 3000,
    [ValidateRange(1,65535)][int]$PortaSite = 3001
)
$ErrorActionPreference = 'Stop'
$dataFolder = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo'
$path = Join-Path $dataFolder 'config.json'
if(-not (Test-Path -LiteralPath $path)){throw 'Inicie primeiro o prototipo para criar as credenciais.'}
$original = Get-Content -LiteralPath $path -Raw
$settings = $original | ConvertFrom-Json
if(-not $HostNotebook) {
    $network = Get-NetIPConfiguration | Where-Object {$_.IPv4DefaultGateway -and $_.IPv4Address -and $_.NetAdapter.Status -eq 'Up'} |
        Sort-Object @{Expression={$_.NetIPv4Interface.InterfaceMetric}} | Select-Object -First 1
    $HostNotebook = $network.IPv4Address.IPAddress | Select-Object -First 1
}
$ip = $null
if(-not [Net.IPAddress]::TryParse($HostNotebook,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or [Net.IPAddress]::IsLoopback($ip)) {
    throw 'Nao foi encontrado IPv4 de rede valido. Conecte o notebook a rede da bancada ou informe -HostNotebook.'
}
function Set-Setting($name,$value) { $settings | Add-Member -NotePropertyName $name -NotePropertyValue $value -Force }
$privateConfig = Join-Path $dataFolder 'firmware\A-01\smart_parking\config.h'
if(Test-Path -LiteralPath $privateConfig) {
    $cpp = [IO.File]::ReadAllText($privateConfig)
    foreach($mapping in @(@('WIFI_SSID','SP_WIFI_SSID'),@('WIFI_PASSWORD','SP_WIFI_PASSWORD'))) {
        if(-not $settings.PSObject.Properties[$mapping[0]]) {
            $match = [regex]::Match($cpp,'(?m)^\s*#define\s+'+$mapping[1]+'\s+"((?:\\.|[^"\\])*)"')
            if($match.Success){Set-Setting $mapping[0] ($match.Groups[1].Value.Replace('\"','"').Replace('\\','\'))}
        }
    }
}
if(-not $settings.PSObject.Properties['WIFI_SSID']){Set-Setting 'WIFI_SSID' ''}
if(-not $settings.PSObject.Properties['WIFI_PASSWORD']){Set-Setting 'WIFI_PASSWORD' ''}
Set-Setting 'MQTT_HOST' $HostNotebook
Set-Setting 'MQTT_PORT' $PortaMqtt
Set-Setting 'API_URL' "http://${HostNotebook}:$PortaApi"
Set-Setting 'SITE_URL' "http://${HostNotebook}:$PortaSite"
if(-not $settings.SECTOR){Set-Setting 'SECTOR' 'A'}
if(-not $settings.SPOTS){Set-Setting 'SPOTS' @('A-01','A-02','A-03')}
if(-not $settings.THRESHOLD_CM){Set-Setting 'THRESHOLD_CM' 60.0}
$updated = $settings | ConvertTo-Json -Depth 10
if($original.Trim() -cne $updated.Trim()) {
    Copy-Item -LiteralPath $path -Destination ($path+'.antes-rede-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')+'.bak')
    [IO.File]::WriteAllText($path,$updated+[Environment]::NewLine,(New-Object Text.UTF8Encoding($true)))
}
Write-Host "Configuracao: $path"
Write-Host "MQTT: ${HostNotebook}:$PortaMqtt | usuario: $($settings.MQTT_USERNAME)"
Write-Host "Site na rede: $($settings.SITE_URL) | painel no notebook: http://localhost:$PortaSite"
Write-Host 'Copie os valores manualmente para config.h. Nenhum arquivo do Arduino foi alterado.'
