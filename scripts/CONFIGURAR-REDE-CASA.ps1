$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
try {
    $profile = Get-NetConnectionProfile -InterfaceAlias 'Wi-Fi'
    if (-not $profile) { throw 'Perfil Wi-Fi nao encontrado.' }
    Set-NetConnectionProfile -InterfaceIndex $profile.InterfaceIndex -NetworkCategory Private
    & (Join-Path $PSScriptRoot 'CONFIGURAR-FIREWALL.ps1')
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao configurar regra do firewall.' }
    Get-NetConnectionProfile -InterfaceAlias 'Wi-Fi' | Select-Object InterfaceAlias,NetworkCategory |
        ConvertTo-Json | Set-Content -LiteralPath (Join-Path $ProjectRoot '.setup\rede-casa-status.json') -Encoding UTF8
} catch {
    $_.Exception.Message | Set-Content -LiteralPath (Join-Path $ProjectRoot '.setup\rede-casa-erro.txt') -Encoding UTF8
    exit 1
}
