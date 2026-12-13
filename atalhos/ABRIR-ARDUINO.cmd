@echo off
setlocal
set "ELECTRON_RUN_AS_NODE="
set "SP_ARDUINO_IDE=%LOCALAPPDATA%\SmartParkingPrototipo\tools\arduino-ide-2.3.11\Arduino IDE.exe"
if not exist "%SP_ARDUINO_IDE%" set "SP_ARDUINO_IDE=%~dp0..\.setup\arduino-ide\Arduino IDE.exe"
if not exist "%SP_ARDUINO_IDE%" (
  echo Arduino IDE nao encontrado no perfil local nem em .setup\arduino-ide.
  pause
  exit /b 1
)
start "" "%SP_ARDUINO_IDE%" "%~dp0..\sensors\esp32\smart_parking\smart_parking.ino"
