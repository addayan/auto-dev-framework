@echo off
chcp 65001 >nul
echo ================================
echo   AI AutoDev - Run Once
echo ================================

echo Cleaning up stale files...
powershell -ExecutionPolicy Bypass -File "D:\auto\scripts\cleanup-startup.ps1" -Project shengong

powershell -ExecutionPolicy Bypass -File "D:\auto\scripts\start-loop.ps1" -Project shengong -Once
