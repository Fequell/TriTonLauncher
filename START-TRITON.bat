@echo off
chcp 65001 >nul
title TriTon Launcher
set "APP_DIR=%~dp0TritonLauncher1\WinterCraftLauncher"

if not exist "%APP_DIR%\package.json" (
  echo [ERROR] Не найдена папка с файлами TriTon Launcher.
  echo Убедись, что архив GitHub распакован полностью.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Для запуска нужен Node.js.
  echo Установи Node.js LTS с официального сайта: https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Не найден npm. Переустанови Node.js LTS.
  pause
  exit /b 1
)

cd /d "%APP_DIR%"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Устанавливаем компоненты лаунчера. Это нужно сделать только при первой установке...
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
  echo [ERROR] Лаунчер завершился с ошибкой. Смотри сообщение выше.
  pause
)
