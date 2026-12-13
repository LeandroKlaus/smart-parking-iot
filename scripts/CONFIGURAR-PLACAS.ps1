param([switch]$DaConfiguracao, [switch]$AtualizarSketchPrincipal)
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$dataFolder = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo'
$settingsPath = Join-Path $dataFolder 'config.json'
if (-not (Test-Path -LiteralPath $settingsPath)) { throw 'Inicie INICIAR-PROTOTIPO.cmd primeiro.' }
$settings = Get-Content -LiteralPath $settingsPath -Raw | ConvertFrom-Json
if($DaConfiguracao) {
    $wifiName = $settings.WIFI_SSID
    $wifiSecret = if([string]::IsNullOrEmpty($settings.WIFI_PASSWORD)){New-Object Security.SecureString}else{ConvertTo-SecureString ([string]$settings.WIFI_PASSWORD) -AsPlainText -Force}
    $brokerHost = $settings.MQTT_HOST
} else {
    $wifiName = Read-Host 'Nome exato do Wi-Fi de 2,4 GHz da bancada'
    $wifiSecret = Read-Host 'Senha do Wi-Fi (nao aparece na tela)' -AsSecureString
    $brokerHost = Read-Host 'IPv4 do notebook na rede da bancada, sem http ou porta'
}
$brokerPort = if($settings.MQTT_PORT){[int]$settings.MQTT_PORT}else{1883}
if($brokerPort -lt 1 -or $brokerPort -gt 65535){throw 'MQTT_PORT invalido.'}
$threshold = if($settings.THRESHOLD_CM){[double]$settings.THRESHOLD_CM}else{60.0}
if([double]::IsNaN($threshold) -or [double]::IsInfinity($threshold) -or $threshold -le 0 -or $threshold -gt 600){throw 'THRESHOLD_CM invalido.'}
$thresholdCpp = $threshold.ToString('0.0###',[Globalization.CultureInfo]::InvariantCulture)
if(-not $settings.MQTT_USERNAME -or -not $settings.MQTT_PASSWORD){throw 'Credenciais MQTT ausentes no config.json.'}
$parsedIp = $null
if (-not $wifiName -or -not [System.Net.IPAddress]::TryParse($brokerHost, [ref]$parsedIp) -or $parsedIp.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) { throw 'Informe nome de rede e IPv4 validos.' }
function CppString([string]$Value) {
    if ($Value.Contains("`n") -or $Value.Contains("`r")) { throw 'Valor com quebra de linha invalido.' }
    return $Value.Replace('\','\\').Replace('"','\"')
}
$secretPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($wifiSecret)
try {
    $wifiPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPtr)
    foreach ($spot in @('A-01','A-02','A-03')) {
        $sketchFolder = Join-Path $dataFolder "firmware\$spot\smart_parking"
        New-Item -ItemType Directory -Force -Path $sketchFolder | Out-Null
        $configFile = Join-Path $sketchFolder 'config.h'
        if (Test-Path -LiteralPath $configFile) { Copy-Item -LiteralPath $configFile -Destination ($configFile + '.' + (Get-Date -Format 'yyyyMMdd-HHmmssfff') + '.bak') }
        $existingSketch = Join-Path $sketchFolder 'smart_parking.ino'
        if (Test-Path -LiteralPath $existingSketch) { Copy-Item -LiteralPath $existingSketch -Destination ($existingSketch + '.' + (Get-Date -Format 'yyyyMMdd-HHmmssfff') + '.bak') }
        Copy-Item -LiteralPath (Join-Path $ProjectRoot 'sensors\esp32\smart_parking\smart_parking.ino') -Destination (Join-Path $sketchFolder 'smart_parking.ino') -Force
        $lines = @('#pragma once',
            ('#define SP_WIFI_SSID "' + (CppString $wifiName) + '"'),
            ('#define SP_WIFI_PASSWORD "' + (CppString $wifiPassword) + '"'),
            ('#define SP_MQTT_HOST "' + $brokerHost + '"'),
            ('#define SP_MQTT_PORT '+$brokerPort),
            ('#define SP_MQTT_USER "' + (CppString $settings.MQTT_USERNAME) + '"'),
            ('#define SP_MQTT_PASSWORD "' + (CppString $settings.MQTT_PASSWORD) + '"'),
            '#define SP_SECTOR "A"', ('#define SP_SPOT "' + $spot + '"'), ('#define SP_THRESHOLD_CM '+$thresholdCpp+'f'))
        [System.IO.File]::WriteAllLines($configFile, $lines, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host "Preparado: $sketchFolder"
    }
    if($AtualizarSketchPrincipal) {
        $mainConfig=Join-Path $ProjectRoot 'sensors\esp32\smart_parking\config.h'
        $mainSpot='A-01'
        if(Test-Path -LiteralPath $mainConfig) {
            $match=[regex]::Match([IO.File]::ReadAllText($mainConfig),'(?m)^\s*#define\s+SP_SPOT\s+"(A-0[123])"')
            if($match.Success){$mainSpot=$match.Groups[1].Value}
            Copy-Item -LiteralPath $mainConfig -Destination ($mainConfig+'.'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')+'.bak')
        }
        Copy-Item -LiteralPath (Join-Path $dataFolder "firmware\$mainSpot\smart_parking\config.h") -Destination $mainConfig -Force
        Write-Host "Sketch principal atualizado para $mainSpot."
    }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPtr)
    $wifiPassword = $null
}
Write-Host 'As configuracoes ficam no seu perfil e contem a senha do Wi-Fi. Nao compartilhe esses arquivos.'
Write-Host 'Nenhuma placa foi gravada. Grave uma por vez, conferindo vaga e porta.'
