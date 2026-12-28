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
  if not exist "%RUNTIME_DIR%\package.json" (
    > "%RUNTIME_DIR%\package.json" echo {"private":true,"name":"triton-runtime","version":"1.0.0"}
  )

  echo Installing TriTon Launcher components...
  echo === Installing Electron and Minecraft library in runtime folder === >> "%LOG%"
  pushd "%RUNTIME_DIR%"
  call npm install --no-save --no-package-lock --no-audit --no-fund electron@45.0.0 minecraft-launcher-core@3.18.2 >> "%LOG%" 2>&1
  set "INSTALL_CODE=%ERRORLEVEL%"
  popd
  if not "%INSTALL_CODE%"=="0" exit /b 20
)

if not exist "%ELECTRON_EXE%" (
  echo Electron executable was not found: "%ELECTRON_EXE%" >> "%LOG%"
  exit /b 21
)
if not exist "%RUNTIME_DIR%\node_modules\minecraft-launcher-core" (
  echo Minecraft library was not found in runtime node_modules. >> "%LOG%"
  exit /b 22
)

echo Starting TriTon Launcher...
set "NODE_PATH=%RUNTIME_DIR%\node_modules"
start "" /D "%APP_DIR%" "%ELECTRON_EXE%" "%APP_DIR%"
if errorlevel 1 exit /b 30

exit /b 0
