@echo off
setlocal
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
  echo === Installing dependencies === >> "%LOG%"
  call npm install --include=dev --no-audit --no-fund --ignore-scripts=false --verbose >> "%LOG%" 2>&1
  if errorlevel 1 exit /b 20
  echo === Installing Electron runtime === >> "%LOG%"
  call npm rebuild electron --no-audit --no-fund --ignore-scripts=false --foreground-scripts --verbose >> "%LOG%" 2>&1
  if errorlevel 1 exit /b 21
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" exit /b 22

start "" /D "%APP_DIR%" "%APP_DIR%node_modules\electron\dist\electron.exe" "%APP_DIR%"
if errorlevel 1 exit /b 30

exit /b 0
