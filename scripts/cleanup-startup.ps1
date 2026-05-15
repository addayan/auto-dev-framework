param(
    [string]$Project = "shengong",
    [switch]$ForceCleanLock
)

$ErrorActionPreference = "Stop"

$autoRoot = "D:\auto"
$configPath = Join-Path $autoRoot "config.json"
$projectRoot = Join-Path $autoRoot ("projects\" + $Project)
$runningDir = Join-Path $projectRoot "running"
$inboxDir = Join-Path $projectRoot "inbox"
$lockFile = Join-Path $projectRoot "worker.lock"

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

function Get-MdCount {
    param(
        [string]$Dir
    )

    if (-not (Test-Path $Dir)) {
        return 0
    }

    return @(Get-ChildItem $Dir -Filter "*.md" -File -ErrorAction SilentlyContinue).Count
}

$stableMode = Get-StableModeEnabled
$runningCount = Get-MdCount -Dir $runningDir
$inboxCount = Get-MdCount -Dir $inboxDir
$lockExists = Test-Path $lockFile

Write-Host "========================================"
Write-Host "AI AutoDev Cleanup Startup"
Write-Host ("Project: " + $Project)
Write-Host ("StableMode: " + $stableMode)
Write-Host ("running: " + $runningCount)
Write-Host ("inbox: " + $inboxCount)
Write-Host ("worker.lock: " + $lockExists)
Write-Host "========================================"

if ($stableMode) {
    Write-Host "Stable mode is enabled."
    Write-Host "This script will NOT move running tasks back to inbox."

    if ($runningCount -gt 0) {
        Write-Host "WARNING: running directory has task files."
        Write-Host "Please handle them manually before running worker."
    }

    if ($lockExists) {
        if ($runningCount -eq 0 -and $ForceCleanLock) {
            Remove-Item $lockFile -Force
            Write-Host "worker.lock removed because ForceCleanLock was specified and running is empty."
        } else {
            Write-Host "worker.lock exists. It will not be removed automatically in stable mode."
            Write-Host "Use -ForceCleanLock only when running is empty and you are sure it is stale."
        }
    }

    Write-Host "Cleanup check finished."
    exit 0
}

Write-Host "Stable mode is disabled."
Write-Host "For safety, this simplified cleanup script still does not move task files automatically."

if ($lockExists -and $runningCount -eq 0 -and $ForceCleanLock) {
    Remove-Item $lockFile -Force
    Write-Host "worker.lock removed."
}

Write-Host "Cleanup check finished."