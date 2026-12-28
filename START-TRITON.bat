@echo off
chcp 65001 >nul
title TriTon Launcher
set "APP_DIR=%~dp0"

if not exist "%APP_DIR%package.json" (
  echo [ERROR] Не найден package.json. Распакуй архив полностью.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Для запуска нужен Node.js LTS: https://nodejs.org/
  pause
  exit /b 1
)

cd /d "%APP_DIR%"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Устанавливаем компоненты лаунчера при первом запуске...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Не удалось установить компоненты.
    pause
    exit /b 1
  )
)

echo Запускаем TriTon Launcher...
call npm start
if errorlevel 1 (
  echo.
  echo [ERROR] Лаунчер завершился с ошибкой.
  pause
)
