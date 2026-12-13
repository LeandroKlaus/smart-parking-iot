$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$checksum = (Get-Content -LiteralPath (Join-Path $ProjectRoot 'pacote\SMART-PARKING-PORTATIL.zip.sha256') -Raw).Trim()
$rootRuntime = Join-Path $env:LOCALAPPDATA ('SPDemo\' + $checksum.Substring(0,12) + '-hardware')
foreach ($name in @('frontend','backend')) {
    $pidFile = Join-Path $rootRuntime "logs\$name.pid"
    if (Test-Path -LiteralPath $pidFile) {
        $serviceId = [int](Get-Content -LiteralPath $pidFile)
        $service = Get-Process -Id $serviceId -ErrorAction SilentlyContinue
        if ($service -and $service.Path -eq (Join-Path $rootRuntime 'runtime\node.exe')) {
            & "$env:SystemRoot\System32\taskkill.exe" /PID $serviceId /T /F
            if ($LASTEXITCODE -ne 0) { throw "Falha ao encerrar $name." }
        }
    }
}
Write-Host 'Verificacao de encerramento concluida. O banco foi preservado.'
