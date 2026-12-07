@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules (
  echo Paketler kuruluyor...
  call npm install
)
node server.js
pause
