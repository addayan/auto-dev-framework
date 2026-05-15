# ==============================
# stop-worker.ps1 - Low memory safe version
# Stop worker with double insurance
# ==============================

param(
    [string]$Project = "shengong",
    [switch]$Force,
    [switch]$Cleanup
)

. "$PSScriptRoot\common.ps1"

$config = Get-AutoProjectConfig -Project $Project

$lockFile = "$($config.project_auto_root)\worker.lock"
$stopFile = "$($config.project_auto_root)\STOP"
$logFile = "$($config.logs_dir)\worker.log"

Write-Host "========================================" -ForegroundColor Yellow
Write-Host "Stopping Worker for project: $Project" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow

# Insurance 1: Send STOP file signal
Write-Host "[Step 1] Sending STOP signal..." -ForegroundColor Cyan
" " | Set-Content -Encoding UTF8 $stopFile

# Wait for worker to respond (max 10 seconds)
Write-Host "[Step 2] Waiting for worker to stop gracefully..." -ForegroundColor Cyan
$waited = 0
$stopped = $false

while ($waited -lt 10) {
    Start-Sleep -Seconds 1
    $waited++

    # Check if lock file has been deleted
    if (-not (Test-Path $lockFile)) {
        Write-Host "[OK] Worker stopped gracefully (lock file removed)" -ForegroundColor Green
        $stopped = $true
        break
    }

    # Check if PID in lock file is still running
    try {
        $lockContent = Get-Content $lockFile -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
        $oldPid = [int]$lockContent.pid
        $process = Get-Process -Id $oldPid -ErrorAction SilentlyContinue

        if (-not $process) {
            Write-Host "[OK] Worker process not found, cleaning lock..." -ForegroundColor Green
            Remove-Item $lockFile -Force -ErrorAction SilentlyContinue
            Remove-Item $stopFile -Force -ErrorAction SilentlyContinue
            $stopped = $true
            break
        }
    } catch {
        # Lock file corrupted, clean up directly
        Write-Host "[OK] Lock file corrupted, cleaning..." -ForegroundColor Green
        Remove-Item $lockFile -Force -ErrorAction SilentlyContinue
        Remove-Item $stopFile -Force -ErrorAction SilentlyContinue
        $stopped = $true
        break
    }

    Write-Host "  Waiting... ($waited/10)" -ForegroundColor Gray
}

# Insurance 2: Force stop if worker doesn't respond
if (-not $stopped) {
    if ($Force -or $Cleanup) {
        Write-Host "[WARNING] Worker did not stop gracefully, forcing..." -ForegroundColor Red

        try {
        $lockContent = Get-Content $lockFile -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
            $oldPid = [int]$lockContent.pid
            $process = Get-Process -Id $oldPid -ErrorAction SilentlyContinue

            if ($process) {
                Write-Host "  Stopping process $oldPid..." -ForegroundColor Yellow
                Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
                Start-Sleep -Seconds 2

                # Check again
                $process2 = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
                if ($process2) {
                    Write-Host "[ERROR] Failed to force stop process $oldPid" -ForegroundColor Red
                } else {
                    Write-Host "[OK] Process forcefully stopped" -ForegroundColor Green
                }
            }
        } catch {
            Write-Host "[WARNING] Error during force stop: $_" -ForegroundColor Yellow
        }

        # Clean up stale files
        Write-Host "[Step 3] Cleaning up stale files..." -ForegroundColor Cyan
        Remove-Item $lockFile -Force -ErrorAction SilentlyContinue
        Remove-Item $stopFile -Force -ErrorAction SilentlyContinue
        $stopped = $true
    } else {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Red
        Write-Host "[WARNING] Worker did not stop within 10 seconds" -ForegroundColor Red
        Write-Host "========================================" -ForegroundColor Red
        Write-Host ""
        Write-Host "Use -Force flag to force stop:" -ForegroundColor Yellow
        Write-Host "  .\stop-worker.ps1 -Project $Project -Force" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Or wait longer:" -ForegroundColor Yellow
        Write-Host "  (Worker will stop when current task completes)" -ForegroundColor Gray
        Write-Host ""
    }
}

# Clean up STOP file
if (Test-Path $stopFile) {
    Remove-Item $stopFile -Force -ErrorAction SilentlyContinue
}

# Final status check
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if (Test-Path $lockFile) {
    Write-Host "[ERROR] Lock file still exists!" -ForegroundColor Red
    try {
        $lockContent = Get-Content $lockFile -Raw -Encoding UTF8 | ConvertFrom-Json
        Write-Host "  PID: $([int]$lockContent.pid)" -ForegroundColor Yellow
        Write-Host "  Started: $($lockContent.started_at)" -ForegroundColor Yellow
    } catch {}
    Write-Host "  Use -Cleanup to forcefully remove:" -ForegroundColor Yellow
    Write-Host "    .\stop-worker.ps1 -Project $Project -Cleanup" -ForegroundColor Gray
} else {
    Write-Host "[SUCCESS] Worker stopped successfully" -ForegroundColor Green
}
Write-Host "========================================" -ForegroundColor Cyan

Write-Host ""
Write-Host "View recent log:" -ForegroundColor Cyan
Write-Host "  Get-Content $logFile -Tail 20" -ForegroundColor Gray
