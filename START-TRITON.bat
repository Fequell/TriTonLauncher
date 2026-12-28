@echo off
setlocal
set "APP_DIR=%~dp0"

if not exist "%APP_DIR%package.json" exit /b 10
where node >nul 2>nul
if errorlevel 1 exit /b 11
where npm >nul 2>nul
if errorlevel 1 exit /b 12

cd /d "%APP_DIR%"
if errorlevel 1 exit /b 13

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" (
  call npm install --include=dev --no-audit --no-fund
  if errorlevel 1 exit /b 20
  call npm rebuild electron --no-audit --no-fund
  if errorlevel 1 exit /b 21
)

if not exist "%APP_DIR%node_modules\electron\dist\electron.exe" exit /b 22

start "" /D "%APP_DIR%" "%APP_DIR%node_modules\electron\dist\electron.exe" "%APP_DIR%"
if errorlevel 1 exit /b 30

exit /b 0
