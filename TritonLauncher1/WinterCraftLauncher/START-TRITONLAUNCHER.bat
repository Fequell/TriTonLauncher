@echo off
setlocal
title TriTonLauncher
cd /d "%~dp0"

echo Starting TriTonLauncher...
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js was not found.
  echo Install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: npm was not found. Reinstall Node.js with PATH enabled.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies. Please wait...
  call npm install
  if errorlevel 1 (
    echo.
    echo ERROR: Dependency installation failed.
    pause
    exit /b 1
  )
)

call npm start
if errorlevel 1 (
  echo.
  echo ERROR: Launcher exited with an error.
  pause
)
endlocal
