# ==============================
# start-worker.ps1 - Low memory safe version
# Start worker in background with lock check
# ==============================

param(
    [string]$Project = "shengong",
    [int]$MaxTasks = 1,
    [int]$SleepSeconds = 5,
    [switch]$LowMemoryMode
)

. "$PSScriptRoot\common.ps1"

$config = Get-AutoProjectConfig -Project $Project

$lockFile = "$($config.project_auto_root)\worker.lock"
$logsDir = $config.logs_dir
$logFile = "$logsDir\worker.log"

# Check worker.lock
if (Test-Path $lockFile) {
    try {
        $lockContent = Get-Content $lockFile -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
        $oldPid = [int]$lockContent.pid
        $startedAt = $lockContent.started_at
        $projectName = $lockContent.project

        $process = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
        if ($process) {
            Write-Host "========================================" -ForegroundColor Red
            Write-Host "[ERROR] Worker already running!" -ForegroundColor Red
            Write-Host "========================================" -ForegroundColor Red
            Write-Host "  Project: $projectName" -ForegroundColor Yellow
            Write-Host "  PID: $oldPid" -ForegroundColor Yellow
            Write-Host "  Started: $startedAt" -ForegroundColor Yellow
            Write-Host "  Process: $($process.ProcessName)" -ForegroundColor Yellow
            Write-Host "========================================" -ForegroundColor Red
            Write-Host ""
            Write-Host "Do NOT start another worker." -ForegroundColor Red
            Write-Host "Use .\stop-worker.ps1 -Project $Project to stop first." -ForegroundColor Cyan
            Write-Host ""
            Write-Host "View current worker log:" -ForegroundColor Cyan
            Write-Host "  Get-Content $logFile -Tail 30 -Wait" -ForegroundColor Gray
            exit 1
        }
    } catch {
        Write-Host "[INFO] Stale lock file found, cleaning..." -ForegroundColor Yellow
        Remove-Item $lockFile -Force -ErrorAction SilentlyContinue
    }
}

# Build arguments
$workerArgs = @(
    "-ExecutionPolicy", "Bypass",
    "-File", "$PSScriptRoot\worker.ps1",
    "-Project", $Project,
    "-MaxTasks", $MaxTasks,
    "-SleepSeconds", $SleepSeconds
)

if ($LowMemoryMode.IsPresent) {
    $workerArgs += "-LowMemoryMode"
}

# Start worker
Write-Host "========================================" -ForegroundColor Green
Write-Host "Starting Worker for project: $Project" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "  MaxTasks: $MaxTasks" -ForegroundColor Cyan
Write-Host "  SleepSeconds: $SleepSeconds" -ForegroundColor Cyan
Write-Host "  LowMemoryMode: $($LowMemoryMode.IsPresent)" -ForegroundColor Cyan
Write-Host ""

try {
    $process = Start-Process -FilePath "powershell" -ArgumentList $workerArgs -NoNewWindow -PassThru
    Start-Sleep -Seconds 2

    if ($process.HasExited) {
        Write-Host "[ERROR] Worker failed to start immediately!" -ForegroundColor Red
        Write-Host "Exit code: $($process.ExitCode)" -ForegroundColor Red
        exit 1
    }

    Write-Host "[SUCCESS] Worker started successfully" -ForegroundColor Green
    Write-Host "  PID: $($process.Id)" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "View worker log:" -ForegroundColor Cyan
    Write-Host "  Get-Content $logFile -Tail 20 -Wait" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Stop worker:" -ForegroundColor Cyan
    Write-Host "  .\stop-worker.ps1 -Project $Project" -ForegroundColor Gray
} catch {
    Write-Host "[ERROR] Failed to start worker: $_" -ForegroundColor Red
    exit 1
}
