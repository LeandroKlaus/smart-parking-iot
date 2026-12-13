$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ErrorActionPreference = 'Stop'
$checksum = (Get-Content -LiteralPath (Join-Path $ProjectRoot 'pacote\SMART-PARKING-PORTATIL.zip.sha256') -Raw).Trim()
$runtimeFolder = Join-Path $env:LOCALAPPDATA ('SPDemo\' + $checksum.Substring(0,12) + '-hardware')
$node = Join-Path $runtimeFolder 'runtime\node.exe'
if (-not (Test-Path -LiteralPath $node)) { throw 'Inicie o prototipo uma vez para extrair o pacote.' }
$testFolder = Join-Path $runtimeFolder 'testes'
New-Item -ItemType Directory -Force -Path $testFolder | Out-Null
$testFile = Join-Path $testFolder 'verificar-hardware-local.mjs'
Copy-Item -LiteralPath (Join-Path $ProjectRoot 'testes\verificar-hardware.mjs') -Destination $testFile -Force
& $node $testFile
if ($LASTEXITCODE -ne 0) { throw 'A verificacao isolada falhou.' }
