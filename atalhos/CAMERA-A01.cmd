@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\INICIAR-CAMERA.ps1" -ArquivoCameras "%~dp0..\sensors\lpr\camera-a01.example.json" -DiagnosticoOCR
pause
