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
  echo Installing launcher components...
  call npm install --include=dev
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
  echo Preparing the Electron runtime...
  call npm rebuild electron
  if errorlevel 1 (
    echo [ERROR] Electron setup failed.
    pause
    exit /b 1
  )
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" (
  echo [ERROR] Electron runtime is still missing.
  echo Try deleting the node_modules folder and run this file again.
  pause
  exit /b 1
)

echo Starting TriTon Launcher...
start "" /D "%APP_DIR%" "%APP_DIR%node_modules\electron\dist\electron.exe" "%APP_DIR%"
if errorlevel 1 (
  echo [ERROR] Windows could not start Electron.
  pause
  exit /b 1
)
endlocal
