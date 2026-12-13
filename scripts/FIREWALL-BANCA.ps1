param([switch]$Remover)
$ErrorActionPreference='Stop'
$ruleName='SmartParking-Banca-Publica-TCP'
$root=Split-Path $PSScriptRoot -Parent
$report=Join-Path $root '.setup\firewall-banca.json'
try {
    $admin=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if(-not $admin){
        $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$PSCommandPath+'"'
        if($Remover){$arguments+=' -Remover'}
        $process=Start-Process -FilePath 'powershell.exe' -Verb RunAs -WindowStyle Hidden -ArgumentList $arguments -Wait -PassThru
        exit $process.ExitCode
    }
    if($Remover) {
        Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
        @{removida=$true} | ConvertTo-Json | Set-Content -LiteralPath $report -Encoding UTF8
        exit 0
    }
    $settings=Get-Content (Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\config.json') -Raw | ConvertFrom-Json
    $listener=Get-NetTCPConnection -LocalPort 1883 -State Listen | Select-Object -First 1
    $node=(Get-Process -Id $listener.OwningProcess).Path
    $allowedBase=Join-Path $env:LOCALAPPDATA 'SPDemo\'
    if(-not $node -or -not $node.StartsWith($allowedBase,[StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetFileName($node) -ne 'node.exe'){throw 'Servidor MQTT nao e o runtime esperado do prototipo.'}
    $network=Get-NetIPConfiguration -InterfaceAlias 'Wi-Fi'
    $address=$network.IPv4Address.IPAddress | Select-Object -First 1
    if($address -ne $settings.MQTT_HOST){throw 'IP atual difere do config.json; atualize a configuracao primeiro.'}
    Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    New-NetFirewallRule -Name $ruleName -DisplayName 'Smart Parking - banca - rede publica local' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 1883,3000,3001 -Profile Public -RemoteAddress LocalSubnet -LocalAddress $address -InterfaceAlias 'Wi-Fi' -Program $node | Out-Null
    @{aplicada=$true;perfil='Public';ip=$address;portas=@(1883,3000,3001);origem='LocalSubnet';programa=$node;interface='Wi-Fi'} | ConvertTo-Json | Set-Content -LiteralPath $report -Encoding UTF8
} catch {
    @{erro=$_.Exception.Message} | ConvertTo-Json | Set-Content -LiteralPath $report -Encoding UTF8
    exit 1
}
