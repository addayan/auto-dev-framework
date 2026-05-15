@echo off
chcp 65001 >nul
title AI AutoDev - Run 1 Task

echo ================================
echo   AI AutoDev - Run 1 Task
echo ================================
echo.
echo Stable mode: run 1 task(s) only.
echo This will NOT start infinite loop.
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\auto\scripts\worker.ps1" -Project shengong -MaxTasks 1

echo.
echo ================================
echo Done. Please check status / logs.
echo ================================
pause