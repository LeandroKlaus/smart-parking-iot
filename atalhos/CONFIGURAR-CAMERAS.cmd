@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\INICIAR-CAMERA.ps1" -Multiplas -ConfigurarCameras -SomenteVideo
pause
