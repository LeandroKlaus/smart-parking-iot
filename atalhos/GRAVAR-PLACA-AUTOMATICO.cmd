@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\GRAVAR-PLACA-AUTOMATICO.ps1"
if errorlevel 1 echo A gravacao nao foi concluida. Confira a mensagem de erro acima.
pause
