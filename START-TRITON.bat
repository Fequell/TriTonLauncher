@echo off
setlocal
title TriTon Launcher
set "APP_DIR=%~dp0"
set "LOG=%APP_DIR%triton-install.log"

if not exist "%APP_DIR%package.json" exit /b 10
where node >nul 2>nul
if errorlevel 1 exit /b 11
where npm >nul 2>nul
if errorlevel 1 exit /b 12

cd /d "%APP_DIR%"
if errorlevel 1 exit /b 13

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" (
  echo === TriTon Launcher setup started === > "%LOG%"
  echo Node version: >> "%LOG%"
  node --version >> "%LOG%" 2>&1
  echo npm version: >> "%LOG%"
  npm --version >> "%LOG%" 2>&1

  echo [1/2] Installing Minecraft launcher libraries...
  echo === Installing production dependencies only === >> "%LOG%"
  call npm install --omit=dev --no-save --no-audit --no-fund --verbose >> "%LOG%" 2>&1
  if errorlevel 1 exit /b 20

  echo [2/2] Downloading Electron runtime...
  echo === Installing Electron runtime separately === >> "%LOG%"
  call npm install --omit=dev --no-save --no-audit --no-fund electron@45.0.0 --verbose >> "%LOG%" 2>&1
  if errorlevel 1 exit /b 21
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" exit /b 22

echo Starting TriTon Launcher...
start "" /D "%APP_DIR%" "%APP_DIR%node_modules\electron\dist\electron.exe" "%APP_DIR%"
if errorlevel 1 exit /b 30

exit /b 0
