@echo off
setlocal
title TriTon Launcher
set "APP_DIR=%~dp0"

if not exist "%APP_DIR%package.json" (
  echo [ERROR] package.json was not found. Extract the complete ZIP archive.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js LTS is required to run TriTon Launcher.
  echo Download it from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Reinstall Node.js LTS and try again.
  pause
  exit /b 1
)

cd /d "%APP_DIR%"
if errorlevel 1 (
  echo [ERROR] Could not open the launcher folder.
  pause
  exit /b 1
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" (
  echo Installing launcher components for the first run...
  call npm install --include=dev --no-save --no-audit --no-fund electron@^45.0.0
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" (
  echo [ERROR] Electron was not installed correctly.
  pause
  exit /b 1
)

start "" /D "%APP_DIR%" "%APP_DIR%node_modules\electron\dist\electron.exe" .
endlocal
