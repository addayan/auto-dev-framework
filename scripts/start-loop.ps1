param(
    [string]$Project = "shengong",
    [int]$IntervalSeconds = 3,
    [switch]$SkipPlanner,
    [switch]$Once,
    [switch]$ForceLoop
)

$ErrorActionPreference = "Stop"

$autoRoot = "D:\auto"
$configPath = Join-Path $autoRoot "config.json"
$projectRoot = Join-Path $autoRoot ("projects\" + $Project)
$workerScript = Join-Path $autoRoot "scripts\worker.ps1"
$lockFile = Join-Path $projectRoot "worker.lock"
$runningDir = Join-Path $projectRoot "running"
$inboxDir = Join-Path $projectRoot "inbox"

function Get-StableModeEnabled {
    if (-not (Test-Path $configPath)) {
        return $true
    }

    try {
        $cfg = Get-Content $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($null -ne $cfg.stable_mode -and $null -ne $cfg.stable_mode.enabled) {
            return [bool]$cfg.stable_mode.enabled
        }
    } catch {
        Write-Host "Failed to read config.json. Stable mode is treated as enabled."
        return $true
    }

    return $true
}

function Get-QueueCount {
    param(
        [string]$Dir
    )

    if (-not (Test-Path $Dir)) {
        return 0
    }

    return @(Get-ChildItem $Dir -Filter "*.md" -File -ErrorAction SilentlyContinue).Count
}

function Test-CanRunWorker {
    if (Test-Path $lockFile) {
        Write-Host "worker.lock exists. Loop is blocked."
        Write-Host $lockFile
        return $false
    }

    $runningCount = Get-QueueCount -Dir $runningDir
    if ($runningCount -gt 0) {
        Write-Host "running directory is not empty. Loop is blocked."
        Write-Host "Please handle running tasks manually first."
        return $false
    }

    return $true
}

$stableMode = Get-StableModeEnabled

Write-Host "========================================"
Write-Host "AI AutoDev Start Loop"
Write-Host ("Project: " + $Project)
Write-Host ("StableMode: " + $stableMode)
Write-Host ("ForceLoop: " + $ForceLoop)
Write-Host ("Once: " + $Once)
Write-Host "========================================"

if ($stableMode -and -not $ForceLoop) {
    Write-Host ""
    Write-Host "Stable mode is enabled. start-loop is disabled by default."
    Write-Host "Use one of these scripts instead:"
    Write-Host "  D:\auto\start1.cmd"
    Write-Host "  D:\auto\start3.cmd"
    Write-Host "  D:\auto\start5.cmd"
    Write-Host ""
    Write-Host "To force loop mode, run:"
    Write-Host "powershell -ExecutionPolicy Bypass -File D:\auto\scripts\start-loop.ps1 -Project shengong -ForceLoop"
    exit 0
}

if (-not (Test-CanRunWorker)) {
    exit 1
}

Write-Host ""
Write-Host "ForceLoop enabled."
Write-Host "Close this window or press Ctrl+C to stop."
Write-Host ""

do {
    if (-not (Test-CanRunWorker)) {
        Write-Host "Loop stopped because state is unsafe."
        break
    }

    $inboxCount = Get-QueueCount -Dir $inboxDir
    if ($inboxCount -le 0) {
        Write-Host "No tasks in inbox."
        if ($Once) {
            break
        }

        Start-Sleep -Seconds $IntervalSeconds
        continue
    }

    Write-Host "Running one task..."
    powershell -NoProfile -ExecutionPolicy Bypass -File $workerScript -Project $Project -MaxTasks 1

    if ($Once) {
        break
    }

    Start-Sleep -Seconds $IntervalSeconds
} while ($true)

Write-Host "start-loop ended."