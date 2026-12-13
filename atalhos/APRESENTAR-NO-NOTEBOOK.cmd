@echo off
title Smart Parking - Demonstracao portatil
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\APRESENTAR-NO-NOTEBOOK.ps1"
if errorlevel 1 (
  echo.
  echo A demonstracao nao iniciou. Leia o erro acima.
  pause
  exit /b 1
)
echo.
echo Demonstracao pronta. Pode fechar esta janela.
pause
