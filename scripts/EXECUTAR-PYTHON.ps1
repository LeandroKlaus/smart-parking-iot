param([Parameter(ValueFromRemainingArguments=$true)][string[]]$ArgumentosPython)
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$pythonLocal = Join-Path $env:LOCALAPPDATA 'SmartParkingPrototipo\python\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonLocal)) { throw 'Prepare o ambiente com PREPARAR-CAMERA.ps1 primeiro.' }
& $pythonLocal @ArgumentosPython
exit $LASTEXITCODE
