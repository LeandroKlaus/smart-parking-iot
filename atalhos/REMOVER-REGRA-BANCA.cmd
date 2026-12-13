@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\FIREWALL-BANCA.ps1" -Remover
pause
