@echo off
cd /d "%~dp0.."
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\EXECUTAR-PYTHON.ps1" "%~dp0..\ferramentas\banco.py"
if errorlevel 1 pause
