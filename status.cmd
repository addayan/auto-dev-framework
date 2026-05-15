@echo off
chcp 65001 >nul
powershell -ExecutionPolicy Bypass -File "D:\auto\scripts\status.ps1" -Project shengong
pause
