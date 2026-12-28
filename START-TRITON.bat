@echo off
setlocal
title TriTon Launcher
set "APP_DIR=%~dp0"
set "RUNTIME_DIR=%APP_DIR%runtime"
set "ELECTRON_EXE=%RUNTIME_DIR%\node_modules\electron\dist\electron.exe"
set "LOG=%APP_DIR%triton-install.log"

if not exist "%APP_DIR%package.json" exit /b 10
where node >nul 2>nul
if errorlevel 1 exit /b 11
where npm >nul 2>nul
if errorlevel 1 exit /b 12

if not exist "%ELECTRON_EXE%" (
  echo === TriTon Launcher setup started === > "%LOG%"
  echo Node version: >> "%LOG%"
  node --version >> "%LOG%" 2>&1
  echo npm version: >> "%LOG%"
  npm --version >> "%LOG%" 2>&1

  if not exist "%RUNTIME_DIR%" mkdir "%RUNTIME_DIR%"
  echo Installing TriTon Launcher components...
  echo === Installing Electron and Minecraft library in isolated runtime === >> "%LOG%"
  call npm install --prefix "%RUNTIME_DIR%" --no-save --no-package-lock --no-audit --no-fund electron@45.0.0 minecraft-launcher-core@3.18.2 >> "%LOG%" 2>&1
  if errorlevel 1 exit /b 20
)

if not exist "%ELECTRON_EXE%" exit /b 21
if not exist "%RUNTIME_DIR%\node_modules\minecraft-launcher-core" exit /b 22

echo Starting TriTon Launcher...
set "NODE_PATH=%RUNTIME_DIR%\node_modules"
start "" /D "%APP_DIR%" "%ELECTRON_EXE%" "%APP_DIR%"
if errorlevel 1 exit /b 30

exit /b 0
