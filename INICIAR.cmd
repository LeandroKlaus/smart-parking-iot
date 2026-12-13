@echo off
setlocal
cd /d "%~dp0"
:menu
cls
echo SMART PARKING
echo.
echo 1 - Iniciar prototipo fisico
echo 2 - Consultar banco de dados
echo 3 - Fazer backup do banco
echo 4 - Iniciar camera da A-02
echo 5 - Abrir Arduino IDE
echo 6 - Configurar as tres placas
echo 7 - Abrir guia do fluxo completo da bancada
echo 8 - Abrir slides da apresentacao
echo 9 - Parar prototipo fisico
echo D - Diagnosticar bancada
echo M - Iniciar varias cameras
echo C - Escolher cameras e pontos (previa sem OCR)
echo A - Atualizar rede, MQTT e config.h automaticamente
echo G - Gravar ESP32 automaticamente (escolher vaga 1, 2 ou 3)
echo T - Testar somente camera A-01 com diagnostico OCR
echo 0 - Sair do menu
echo.
choice /C 1234567890DMCATG /N /M "Escolha uma opcao: "
set "SP_OPCAO=%errorlevel%"
if "%SP_OPCAO%"=="16" start "" "%~dp0atalhos\GRAVAR-PLACA-AUTOMATICO.cmd"
if "%SP_OPCAO%"=="10" exit /b 0
if "%SP_OPCAO%"=="11" start "" "%~dp0atalhos\DIAGNOSTICAR-BANCADA.cmd"
if "%SP_OPCAO%"=="12" start "" "%~dp0atalhos\CAMERAS-MULTIPLAS.cmd"
if "%SP_OPCAO%"=="13" start "" "%~dp0atalhos\CONFIGURAR-CAMERAS.cmd"
if "%SP_OPCAO%"=="14" start "" "%~dp0atalhos\ABRIR-CONFIG-AUTOMATICA.cmd"
if "%SP_OPCAO%"=="15" start "" "%~dp0atalhos\CAMERA-A01.cmd"
if "%SP_OPCAO%"=="1" start "" "%~dp0atalhos\INICIAR-PROTOTIPO.cmd"
if "%SP_OPCAO%"=="2" start "" "%~dp0atalhos\ABRIR-BANCO.cmd"
if "%SP_OPCAO%"=="3" start "" "%~dp0atalhos\BACKUP-BANCO.cmd"
if "%SP_OPCAO%"=="4" start "" "%~dp0atalhos\CAMERA-A02.cmd"
if "%SP_OPCAO%"=="5" start "" "%~dp0atalhos\ABRIR-ARDUINO.cmd"
if "%SP_OPCAO%"=="6" start "" "%~dp0atalhos\CONFIGURAR-PLACAS.cmd"
if "%SP_OPCAO%"=="7" start "" "%~dp0documentacao\guias\FLUXO_COMPLETO_BANCADA.md"
if "%SP_OPCAO%"=="8" start "" "%~dp0apresentacao\apresentacao.html"
if "%SP_OPCAO%"=="9" start "" "%~dp0atalhos\PARAR-PROTOTIPO.cmd"
goto menu
