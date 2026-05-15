param(
    [string]$Project = "shengong"
)

$ErrorActionPreference = "SilentlyContinue"
$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$autoRoot = "D:\auto"
$projectRoot = Join-Path $autoRoot "projects\$Project"
$configPath = Join-Path $autoRoot "config.json"

$inboxDir = Join-Path $projectRoot "inbox"
$runningDir = Join-Path $projectRoot "running"
$doneDir = Join-Path $projectRoot "done"
$failedDir = Join-Path $projectRoot "failed"
$logsDir = Join-Path $projectRoot "logs"
$nextTasksDir = Join-Path $projectRoot "next_tasks"
$reviewsDir = Join-Path $projectRoot "reviews"
$lockFile = Join-Path $projectRoot "worker.lock"

function Count-Files($path, $filter = "*") {
    if (-not (Test-Path -LiteralPath $path)) {
        return "Directory not found"
    }
    return (Get-ChildItem -LiteralPath $path -File -Filter $filter -ErrorAction SilentlyContinue | Measure-Object).Count
}

function Show-RecentFiles($title, $path, $filter = "*", $count = 5) {
    Write-Host ""
    Write-Host "[$title]"
    if (-not (Test-Path -LiteralPath $path)) {
        Write-Host "Directory not found: $path"
        return
    }

    $files = Get-ChildItem -LiteralPath $path -File -Filter $filter -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First $count

    if (-not $files -or $files.Count -eq 0) {
        Write-Host "No files"
        return
    }

    foreach ($file in $files) {
        Write-Host ("- {0}  {1}" -f $file.Name, $file.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss"))
    }
}

# --- Read stable_mode config ---
$stableModeEnabled = $false
$defaultMaxTasks = 1
$allowOptions = @(1, 3, 5)
$disableStartLoop = $true
$noReviewToInbox = $true
$noAutoCleanupRunning = $true
$protectCoreScripts = $true
$allNewTasksToPending = $true

if (Test-Path -LiteralPath $configPath) {
    try {
        $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($config.stable_mode) {
            $sm = $config.stable_mode
            $stableModeEnabled = if ($sm.enabled -eq $true) { $true } else { $false }
            if ($sm.default_max_tasks) { $defaultMaxTasks = $sm.default_max_tasks }
            if ($sm.allow_max_tasks_options) { $allowOptions = $sm.allow_max_tasks_options }
            $disableStartLoop = if ($sm.disable_start_loop_by_default -eq $true) { $true } else { $false }
            $noReviewToInbox = if ($sm.no_review_to_inbox -eq $true) { $true } else { $false }
            $noAutoCleanupRunning = if ($sm.no_auto_cleanup_running_to_inbox -eq $true) { $true } else { $false }
            $protectCoreScripts = if ($sm.protect_core_scripts -eq $true) { $true } else { $false }
            $allNewTasksToPending = if ($sm.all_new_tasks_to_pending -eq $true) { $true } else { $false }
        }
    } catch {}
}

Write-Host "=================================================="
Write-Host "AI AutoDev Status"
Write-Host "Project: $Project"
Write-Host "Project Root: $projectRoot"
Write-Host "=================================================="

if (-not (Test-Path -LiteralPath $projectRoot)) {
    Write-Host "Project directory not found. Check the Project parameter."
    exit 1
}

Write-Host ""
Write-Host "[Queue Counts]"
Write-Host ("inbox:       {0}" -f (Count-Files $inboxDir "*.md"))
Write-Host ("running:     {0}" -f (Count-Files $runningDir "*.md"))
Write-Host ("done:        {0}" -f (Count-Files $doneDir "*.md"))
Write-Host ("failed:      {0}" -f (Count-Files $failedDir "*.md"))
Write-Host ("logs:        {0}" -f (Count-Files $logsDir "*.log"))
Write-Host ("next_tasks:  {0}" -f (Count-Files $nextTasksDir "*.md"))
Write-Host ("reviews:     {0}" -f (Count-Files $reviewsDir "*.md"))

Write-Host ""
Write-Host "[Stable Mode]"
if ($stableModeEnabled) {
    Write-Host "Stable Mode: ON" -ForegroundColor Green
} else {
    Write-Host "Stable Mode: OFF" -ForegroundColor Yellow
}
Write-Host ("Default Max Tasks: {0}" -f $defaultMaxTasks)
Write-Host ("Allowed Values: {0}" -f ($allowOptions -join ' / '))
if ($disableStartLoop) {
    Write-Host "start-loop: disabled by default" -ForegroundColor Cyan
} else {
    Write-Host "start-loop: enabled by default"
}
if ($noReviewToInbox) {
    Write-Host "REVIEW: goes to reviews, not inbox" -ForegroundColor Cyan
} else {
    Write-Host "REVIEW: goes to inbox"
}
if ($noAutoCleanupRunning) {
    Write-Host "running stale: manual cleanup required" -ForegroundColor Yellow
} else {
    Write-Host "running stale: auto cleanup"
}
if ($protectCoreScripts) {
    Write-Host "core scripts: protected" -ForegroundColor Cyan
} else {
    Write-Host "core scripts: unprotected"
}
if ($allNewTasksToPending) {
    Write-Host "new tasks: go to pending first" -ForegroundColor Cyan
} else {
    Write-Host "new tasks: go directly to inbox"
}

Write-Host ""
Write-Host "[Worker Status]"

if (Test-Path -LiteralPath $lockFile) {
    Write-Host "Found worker.lock: $lockFile"

    try {
        $lockContent = Get-Content -LiteralPath $lockFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $workerPid = [int]$lockContent.pid
        $startedAt = $lockContent.started_at
        $maxTasks = $lockContent.max_tasks
        $lowMemoryMode = $lockContent.low_memory_mode

        $process = Get-Process -Id $workerPid -ErrorAction SilentlyContinue

        if ($process) {
            Write-Host "Worker: RUNNING"
            Write-Host "PID: $workerPid"
            Write-Host "Started: $startedAt"
            Write-Host "Max Tasks: $maxTasks"
            Write-Host "Low Memory: $lowMemoryMode"
        } else {
            Write-Host "Worker: stale lock file, no process"
            Write-Host "Suggestion: verify no worker is running, then use stop-worker.ps1 to clean up."
        }
    } catch {
        Write-Host "Worker: worker.lock exists but cannot be parsed"
        Write-Host "Suggestion: verify no worker is running, then handle the lock file."
    }
} else {
    Write-Host "Worker: not running"
}

Show-RecentFiles "Recent inbox tasks" $inboxDir "*.md" 5
Show-RecentFiles "Recent running tasks" $runningDir "*.md" 5
Show-RecentFiles "Recent failed tasks" $failedDir "*.md" 5
Show-RecentFiles "Recent logs" $logsDir "*.log" 5

Write-Host ""
Write-Host "[Safety Warnings]"
$runningCount = if (Test-Path -LiteralPath $runningDir) { (Get-ChildItem -LiteralPath $runningDir -File -Filter "*.md" | Measure-Object).Count } else { 0 }
$failedCount = if (Test-Path -LiteralPath $failedDir) { (Get-ChildItem -LiteralPath $failedDir -File -Filter "*.md" | Measure-Object).Count } else { 0 }

if ($runningCount -gt 1) {
    Write-Host "- Multiple tasks in running. Check for anomalies first."
}
if ($failedCount -gt 0) {
    Write-Host "- Failed tasks exist. Review before re-running."
}
if (Test-Path -LiteralPath $lockFile) {
    Write-Host "- Confirm no duplicate worker before starting."
}

if ($stableModeEnabled) {
    Write-Host ""
    Write-Host "[Stable Mode Tips]"
    Write-Host "- Use start1.cmd to run 1 task"
    Write-Host "- Use start3.cmd to run 3 tasks"
    Write-Host "- Use start5.cmd to run 5 tasks"
    Write-Host "- Infinite loop not recommended; use -ForceLoop if needed"
    Write-Host "- Check reviews directory for REVIEW tasks"
    Write-Host "- Stale running tasks require manual cleanup"
}

Write-Host ""
Write-Host "Status check complete."
