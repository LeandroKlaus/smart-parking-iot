@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\SINCRONIZAR-REDE-E-ARDUINO.ps1" -NaoPerguntar
if errorlevel 1 echo A atualizacao nao foi concluida. Confira a mensagem acima.
pause
