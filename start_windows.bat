@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==================================================
echo   Xmas Tree Party - Windows Launcher
echo ==================================================

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] Node.js chua duoc cai dat!
    echo Vui long tai Node.js LTS tai: https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo [INFO] Dang cai dat thu vien lan dau (npm install)...
    call npm install
    if %errorlevel% neq 0 (
        echo [LOI] Cai dat thu vien that bai.
        pause
        exit /b 1
    )
)

echo [INFO] Dang khoi dong server...
echo [TIP] Hay chia se dia chi LAN http://192.168.x.x:3000 ben duoi cho ban be cung Wi-Fi!
node server.js
pause
