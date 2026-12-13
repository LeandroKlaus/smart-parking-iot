param(
    [ValidateSet('A-01','A-02','A-03')][string]$Vaga,
    [switch]$SomenteVerificar
)
$ErrorActionPreference = 'Stop'
if (-not $Vaga) {
    Write-Host 'Deixe somente a placa a gravar conectada por USB ao computador.'
    Write-Host 'As outras placas podem continuar na rede, alimentadas por carregadores USB.'
    Write-Host 'Feche o Arduino IDE e o Monitor Serial antes de continuar.'
    $choice = Read-Host 'Qual vaga esta nesta placa? Digite 1, 2 ou 3'
    if ($choice -notmatch '^[123]$') { throw 'Opcao invalida. Nenhuma placa foi gravada.' }
    $Vaga = 'A-0' + $choice
}
# Detectar antes de alterar arquivos ou compilar. Nunca escolher COM1 por tentativa.
& (Join-Path $PSScriptRoot 'GRAVAR-ESP32.ps1') -Vaga $Vaga -SomenteDetectarPorta
if ($SomenteVerificar) {
    & (Join-Path $PSScriptRoot 'SINCRONIZAR-REDE-E-ARDUINO.ps1') -NaoPerguntar -SomenteVerificar
    Write-Host 'Verificacao concluida. Nenhuma placa foi gravada e nenhum arquivo foi alterado.'
    return
}
& (Join-Path $PSScriptRoot 'SINCRONIZAR-REDE-E-ARDUINO.ps1') -NaoPerguntar
# Cada vaga tem seu proprio config.h e gera deviceId/topico MQTT exclusivos.
& (Join-Path $PSScriptRoot 'GRAVAR-ESP32.ps1') -Vaga $Vaga -Gravar
Write-Host "Confira $Vaga em http://localhost:3001/hardware. Aguarde a conexao e as primeiras leituras validas."
Write-Host 'Depois do teste, mantenha a placa alimentada. Repita a opcao G para outra vaga.'
