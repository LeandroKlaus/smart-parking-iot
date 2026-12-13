param([switch]$AbrirJson,[switch]$NaoPerguntar,[switch]$SomenteVerificar)
$ErrorActionPreference='Stop'
$base=Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo'
$settingsPath=Join-Path $base 'config.json'
if(-not (Test-Path -LiteralPath $settingsPath)){throw 'Inicie primeiro o prototipo para criar as credenciais locais.'}
$settings=Get-Content -LiteralPath $settingsPath -Raw | ConvertFrom-Json
$netsh=Join-Path $env:SystemRoot 'System32\netsh.exe'
# Capturar somente na memoria. Nunca imprimir a saida com as chaves do Windows.
$interfaces=@(& $netsh wlan show interfaces 2>$null)
if($LASTEXITCODE -ne 0){$interfaces=@()}
$records=@(); $record=$null
foreach($line in $interfaces) {
    if($line -match '^\s*(?:Name|Nome)\s*:\s*(.+)$') {
        if($record){$records+=$record}; $record=@{Name=$Matches[1].Trim()}
    } elseif($record -and $line -match '^\s*SSID\s*:\s*(.+)$'){$record.SSID=$Matches[1]
    } elseif($record -and $line -match '^\s*(?:Profile|Perfil)\s*:\s*(.+)$'){$record.Profile=$Matches[1]}
}
if($record){$records+=$record}
$networks=@(Get-NetIPConfiguration | Where-Object {$_.IPv4DefaultGateway -and $_.IPv4Address -and $_.NetAdapter.Status -eq 'Up'} |
    Where-Object {$_.InterfaceAlias -notmatch '(?i)vethernet|virtual|vmware|vbox|vpn|tailscale|zerotier|loopback|docker|\b(tap|tun)\b'} |
    Sort-Object @{Expression={$_.NetIPv4Interface.InterfaceMetric}})
$connection=$null; $network=$null
foreach($candidate in $networks) {
    $matched=$records | Where-Object {$_.Name -eq $candidate.InterfaceAlias -and $_.SSID} | Select-Object -First 1
    if($matched){$connection=$matched;$network=$candidate;break}
}
if(-not $connection) {
    $network=$networks | Select-Object -First 1
    if(-not $network){throw 'Nenhuma rede fisica com IPv4 e gateway. Conecte o computador ao roteador da bancada.'}
    # Ethernet nao revela o nome nem a senha do Wi-Fi do roteador.
    $ssid=[string]$settings.WIFI_SSID
    $password=[string]$settings.WIFI_PASSWORD
    if(-not $ssid) {
        $mainConfig=Join-Path (Split-Path $PSScriptRoot -Parent) 'sensors\esp32\smart_parking\config.h'
        if(Test-Path -LiteralPath $mainConfig) {
            $cpp=[IO.File]::ReadAllText($mainConfig)
            $ssidMatch=[regex]::Match($cpp,'(?m)^\s*#define\s+SP_WIFI_SSID\s+"((?:\\.|[^"\\])*)"')
            $passwordMatch=[regex]::Match($cpp,'(?m)^\s*#define\s+SP_WIFI_PASSWORD\s+"((?:\\.|[^"\\])*)"')
            if($ssidMatch.Success -and $passwordMatch.Success) {
                $ssid=$ssidMatch.Groups[1].Value.Replace('\"','"').Replace('\\','\')
                $password=$passwordMatch.Groups[1].Value.Replace('\"','"').Replace('\\','\')
            }
        }
    }
    if(-not $ssid){throw 'Computador por cabo e nenhum Wi-Fi registrado. Conecte o computador uma vez ao Wi-Fi de 2,4 GHz da bancada e execute novamente.'}
    Write-Host 'Computador por cabo: IP e MQTT serao atualizados; o Wi-Fi registrado sera preservado.'
    Write-Host "Wi-Fi preservado: $ssid. Ele precisa permitir acesso a rede do computador."
    Write-Host 'Nao e possivel descobrir a senha ou confirmar essa rede pelo cabo Ethernet.'
} else {
$ssid=$connection.SSID
$wifiProfileName=if($connection.Profile){$connection.Profile}else{$ssid}
$details=@(& $netsh wlan show profile ("name="+$wifiProfileName) ("interface="+$connection.Name) key=clear 2>$null)
if(($details -join "`n") -match '(?i)(WPA[23]?-Enterprise|WPA[23]?-Empresarial)') {
    throw 'A rede atual usa autenticacao empresarial. Este firmware usa nome e senha de Wi-Fi pessoal; use uma rede de bancada ou hotspot de 2,4 GHz que permita comunicacao local.'
}
$password=$null; $found=$false
foreach($line in $details) {
    if($line -match '^\s*(?:Key Content|Conte.+? da Chave)\s*:\s(.*)$'){$password=$Matches[1];$found=$true;break}
}
if(-not $found) {
    if($settings.WIFI_SSID -ceq $ssid -and $settings.PSObject.Properties['WIFI_PASSWORD']) {
        $password=[string]$settings.WIFI_PASSWORD
        Write-Host 'Senha nao recuperada do Windows; usando a senha ja registrada para esta mesma rede.'
    } elseif($NaoPerguntar){throw 'Senha da nova rede indisponivel. Execute o atalho normalmente para informa-la.'
    } else {
        $secure=Read-Host "Senha do Wi-Fi $ssid (nao aparece na tela)" -AsSecureString
        $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        try{$password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
    }
}
}
if($SomenteVerificar) {
    Write-Host "Verificacao sem alterar arquivos: Wi-Fi $ssid | servidor $($network.IPv4Address.IPAddress | Select-Object -First 1)"
    $password=$null; $details=$null; $settings=$null
    return
}
try {
    $mqttPort=if($settings.MQTT_PORT){[int]$settings.MQTT_PORT}else{1883}
    $apiPort=if($settings.API_URL){([uri]$settings.API_URL).Port}else{3000}
    $sitePort=if($settings.SITE_URL){([uri]$settings.SITE_URL).Port}else{3001}
    & (Join-Path $PSScriptRoot 'ATUALIZAR-CONFIGURACAO.ps1') -HostNotebook ($network.IPv4Address.IPAddress | Select-Object -First 1) -PortaMqtt $mqttPort -PortaApi $apiPort -PortaSite $sitePort 6>$null
    $settings=Get-Content -LiteralPath $settingsPath -Raw | ConvertFrom-Json
    $old=Get-Content -LiteralPath $settingsPath -Raw
    $settings | Add-Member -NotePropertyName WIFI_SSID -NotePropertyValue $ssid -Force
    $settings | Add-Member -NotePropertyName WIFI_PASSWORD -NotePropertyValue $password -Force
    $updated=$settings | ConvertTo-Json -Depth 10
    if($old.Trim() -cne $updated.Trim()) {
        Copy-Item -LiteralPath $settingsPath -Destination ($settingsPath+'.antes-wifi-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')+'.bak')
        [IO.File]::WriteAllText($settingsPath,$updated+[Environment]::NewLine,(New-Object Text.UTF8Encoding($true)))
    }
    & (Join-Path $PSScriptRoot 'CONFIGURAR-PLACAS.ps1') -DaConfiguracao -AtualizarSketchPrincipal
    Write-Host "Rede preparada: $ssid | MQTT: $($settings.MQTT_HOST):$mqttPort"
    Write-Host 'Proximo passo: abrir o sketch da vaga e fazer Upload no ESP32 por USB. Nada foi gravado automaticamente.'
    Write-Host 'Para conectar o MQTT, mantenha o prototipo fisico iniciado pela opcao 1 do INICIAR.cmd.'
    if($AbrirJson){Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\notepad.exe') -ArgumentList ('"'+$settingsPath+'"')}
} finally {$password=$null;$details=$null;$settings=$null}
