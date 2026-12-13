$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$ruleName = 'SmartParking-Bancada-TCP'
try {
    if (-not (Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -Name $ruleName -DisplayName 'Smart Parking bancada' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 1883,3000,3001 -Profile Private -RemoteAddress LocalSubnet | Out-Null
    }
    $rule = Get-NetFirewallRule -Name $ruleName
    $ports = $rule | Get-NetFirewallPortFilter
    $addresses = $rule | Get-NetFirewallAddressFilter
    [pscustomobject]@{Name=$rule.Name;Enabled=[string]$rule.Enabled;Profile=[string]$rule.Profile;Ports=$ports.LocalPort;RemoteAddress=$addresses.RemoteAddress} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $ProjectRoot '.setup\firewall-status.json') -Encoding UTF8
} catch {
    $_.Exception.Message | Set-Content -LiteralPath (Join-Path $ProjectRoot '.setup\firewall-error.txt') -Encoding UTF8
    exit 1
}
exit 0
