$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
# Os dois inicializadores utilizam a mesma versão portátil conferida por SHA-256.
$launcher = Join-Path $PSScriptRoot 'APRESENTAR-NO-NOTEBOOK.ps1'
if (-not (Test-Path -LiteralPath $launcher)) { throw 'Inicializador portátil não encontrado.' }
& $launcher
