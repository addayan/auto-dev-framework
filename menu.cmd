@echo off
chcp 65001 >nul
title AI AutoDev - Stable Mode Menu

echo ================================
echo   AI AutoDev - Stable Mode
echo ================================
echo.
echo Stable mode: start-loop is disabled by default.
echo.
echo Choose how to run tasks:
echo.
echo   start1.cmd   - Run 1 task
echo   start3.cmd   - Run 3 tasks
echo   start5.cmd   - Run 5 tasks
echo.
echo For infinite loop mode, run manually:
echo.
echo   powershell -ExecutionPolicy Bypass -File "D:\auto\scripts\start-loop.ps1" -Project shengong -ForceLoop
echo.
echo Close this window and use one of the scripts above.
echo.
echo ================================
pause
