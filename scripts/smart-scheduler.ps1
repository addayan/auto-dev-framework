# ==============================
# smart-scheduler.ps1
# Read tasks from inbox first, fall back to task_pool
# ==============================

param(
    [string]$Project = "shengong",
    [string]$Mode = "release"
)

$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$Root = "D:\auto"
$ProjectRoot = Join-Path $Root "projects\$Project"

$TaskPoolDir = Join-Path $ProjectRoot "task_pool"
$InboxDir = Join-Path $ProjectRoot "inbox"
$RunningDir = Join-Path $ProjectRoot "running"
$DoneDir = Join-Path $ProjectRoot "done"
$FailedDir = Join-Path $ProjectRoot "failed"
$BlockedDir = Join-Path $ProjectRoot "blocked"
$PausedDir = Join-Path $ProjectRoot "paused"
$LogsDir = Join-Path $ProjectRoot "logs"

$TaskProcessPath = Join-Path $ProjectRoot "task_process.md"
$SchedulerStatePath = Join-Path $ProjectRoot "scheduler_state.json"
$DashboardScript = Join-Path $Root "scripts\update-dashboard.ps1"

New-Item -ItemType Directory -Force -Path $TaskPoolDir | Out-Null
New-Item -ItemType Directory -Force -Path $InboxDir | Out-Null
New-Item -ItemType Directory -Force -Path $RunningDir | Out-Null
New-Item -ItemType Directory -Force -Path $DoneDir | Out-Null
New-Item -ItemType Directory -Force -Path $FailedDir | Out-Null
New-Item -ItemType Directory -Force -Path $BlockedDir | Out-Null
New-Item -ItemType Directory -Force -Path $PausedDir | Out-Null
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

$MaxRelease = 5
$MaxModify = 8
$MaxReadonly = 8
$MaxDoc = 5
$MaxBigChange = 0
$dynamicLimitApplied = $false

# Override limits based on failed count
if ($failedCount -gt 0) {
    if ($failedCount -ge 10) {
        $MaxRelease = [Math]::Min($MaxRelease, 3)
        $MaxModify = 0
        $MaxReadonly = 8
        $MaxDoc = 5
        $MaxBigChange = 0
        $dynamicLimitApplied = $true
        Add-TaskProcess "DYNAMIC LIMIT: failed=$failedCount >= 10, modify=0, max_release=$MaxRelease (readonly/doc only)"
    } else {
        $MaxRelease = [Math]::Min($MaxRelease, 3)
        $dynamicLimitApplied = $true
        Add-TaskProcess "DYNAMIC LIMIT: failed=$failedCount > 0, max_release=$MaxRelease"
    }
}

function Count-Md {
    param([string]$Path)
    if (!(Test-Path $Path)) { return 0 }
    return @(Get-ChildItem $Path -Filter "*.md" -ErrorAction SilentlyContinue).Count
}

function Add-TaskProcess {
    param([string]$Message)

    $time = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "- [$time] $Message"

    if (!(Test-Path $TaskProcessPath)) {
        $init = @"
# AI AutoDev Task Process

Updated: $time

## 1. Current Execution Strategy

- Mode: Smart Scheduler
- Task Source: inbox > task_pool
- Execution Queue: inbox
- Single Channel: Yes
- Failure Circuit Breaker: ON
- Big Change Auto-Execute: OFF

## 2. Current Model Routing

| Purpose | Current Model |
|---------|---------------|
| Planner Primary | openai/gpt-5.4-fast |
| Planner Fallback | opencode/minimax-m2.5-free |
| Deep Backup | openai/gpt-5.5 |
| Modify Executor | opencode/minimax-m2.5-free |
| Doc Executor | opencode/minimax-m2.5-free |
| Readonly Scan | opencode/ring-2.6-1t-free |

## 3. Current Task Counts

Pending update.

## 4. Current Progress

Pending update.

## 5. Health Status

Pending update.

## 6. Recent Schedule Log

"@
        $init | Set-Content -Encoding UTF8 $TaskProcessPath
    }

    Add-Content -Encoding UTF8 -Path $TaskProcessPath -Value $line
}

function Get-TaskType {
    param([System.IO.FileInfo]$File)

    $name = $File.Name.ToLower()
    $text = ""
    try {
        $text = (Get-Content $File.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue).ToLower()
    }
    catch {
        $text = ""
    }

    $all = $name + "`n" + $text

    if ($all -match "\u5927\u6539|\u91CD\u6784|\u6838\u5FC3\u7CFB\u7EDF|project\\.godot|refactor|big") {
        return "big_change"
    }

    if ($all -match "\u6587\u6863|\u8BB0\u5F55|summary|doc") {
        return "doc"
    }

    if ($all -match "\u53EA\u8BFB|\u6D4B\u8BD5|\u9A8C\u6536|\u68C0\u67E5|scan|test|check|readonly|accept") {
        return "readonly"
    }

    if ($all -match "\u5F00\u53D1|\u4FEE\u590D|\u4F18\u5316|dev|fix|optimize") {
        return "modify"
    }

    return "modify"
}

function Is-RecoveryTask {
    param([System.IO.FileInfo]$File)

    $name = $File.Name.ToLower()
    $text = ""
    try {
        $text = (Get-Content $File.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue).ToLower()
    }
    catch {
        $text = ""
    }

    $all = $name + "`n" + $text

    return ($all -match "review|fix|acceptance|\u590D\u76D8|\u4FEE\u590D|\u9A8C\u6536|\u5931\u8D25")
}

function Get-TaskDependencies {
    param([System.IO.FileInfo]$File)

    try {
        $content = Get-Content $File.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    }
    catch {
        return @()
    }

    if ([string]::IsNullOrWhiteSpace($content)) {
        return @()
    }

    if ($content -notmatch "## Depends On") {
        return @()
    }

    $deps = @()
    $inDepSection = $false

    $lines = $content -split "`n"
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $trimmed = $lines[$i].Trim()

        if ($trimmed -match "^##\s+Depends\s+On") {
            $inDepSection = $true
            $rest = $trimmed -replace "^##\s+Depends\s+On\s*", ""
            if (-not [string]::IsNullOrWhiteSpace($rest)) {
                $rest -split "," | ForEach-Object {
                    $item = $_.Trim() -replace '^-\s*', '' -replace '^:\s*', ''
                    if (-not [string]::IsNullOrWhiteSpace($item)) { $deps += $item }
                }
            }
            continue
        }

        if ($inDepSection) {
            if ($trimmed -match "^##\s" -or ($trimmed -match "^---+\s*$")) {
                break
            }
            if ([string]::IsNullOrWhiteSpace($trimmed)) {
                continue
            }
            $dep = $trimmed -replace "^- ", "" -replace "^\* ", ""
            if (-not [string]::IsNullOrWhiteSpace($dep)) {
                $dep -split "," | ForEach-Object {
                    $item = $_.Trim()
                    if (-not [string]::IsNullOrWhiteSpace($item)) { $deps += $item }
                }
            }
        }
    }

    return ($deps | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique)
}

function Test-TaskDependenciesMet {
    param(
        [string[]]$Dependencies,
        [string]$DoneDir
    )

    if ($Dependencies.Count -eq 0) {
        return $true
    }

    $doneTasks = Get-ChildItem $DoneDir -Filter "*.md" -ErrorAction SilentlyContinue

    foreach ($dep in $Dependencies) {
        $matched = $false
        foreach ($doneTask in $doneTasks) {
            if ($doneTask.BaseName -match "^$dep[\s_-]") {
                $matched = $true
                break
            }
            if ($doneTask.BaseName -eq $dep) {
                $matched = $true
                break
            }
        }
        if (-not $matched) {
            return $false
        }
    }

    return $true
}

function Update-DashboardSafe {
    if (Test-Path $DashboardScript) {
        try {
            powershell -ExecutionPolicy Bypass -File $DashboardScript -Project $Project | Out-Null
            Add-TaskProcess "dashboard updated"
        }
        catch {
            Add-TaskProcess "dashboard update failed"
        }
    }
}

function Sanitize-TaskName {
    param([string]$Name)
    $sanitized = $Name -replace '[\\/:*?"<>|]', '_'
    $sanitized = $sanitized -replace '\s+', ' '
    $sanitized = $sanitized.Trim()
    if ($sanitized.Length -gt 200) {
        $base = [System.IO.Path]::GetFileNameWithoutExtension($sanitized)
        $ext = [System.IO.Path]::GetExtension($sanitized)
        if ($base.Length -gt 195) {
            $base = $base.Substring(0, 195)
        }
        $sanitized = $base + $ext
    }
    return $sanitized
}

$inboxCount = Count-Md $InboxDir
$runningCount = Count-Md $RunningDir
$doneCount = Count-Md $DoneDir
$failedCount = Count-Md $FailedDir
$poolCount = Count-Md $TaskPoolDir

Add-TaskProcess "scheduler started: inbox=$inboxCount pool=$poolCount running=$runningCount done=$doneCount failed=$failedCount"

if ($runningCount -gt 0) {
    Add-TaskProcess "no release: running task exists"
    Write-Host "No release: running task exists." -ForegroundColor Yellow
    Update-DashboardSafe
    exit 0
}

# Determine task source: inbox first, fall back to task_pool
$tasks = $null
$sourceDir = $null
$sourceName = ""

if ($inboxCount -gt 0) {
    $sourceDir = $InboxDir
    $sourceName = "inbox"
    $tasks = Get-ChildItem $InboxDir -Filter "*.md" -ErrorAction SilentlyContinue | Sort-Object Name
    Add-TaskProcess "source: inbox ($inboxCount tasks)"
} elseif ($poolCount -gt 0) {
    $sourceDir = $TaskPoolDir
    $sourceName = "task_pool"
    $tasks = Get-ChildItem $TaskPoolDir -Filter "*.md" -ErrorAction SilentlyContinue | Sort-Object Name
    Add-TaskProcess "source: task_pool ($poolCount tasks)"
} else {
    Add-TaskProcess "no source: inbox empty, task_pool empty"
    Write-Host "No task found: inbox and task_pool are both empty." -ForegroundColor Yellow
    Update-DashboardSafe
    exit 0
}

$released = 0
$modifyReleased = 0
$readonlyReleased = 0
$docReleased = 0
$blocked = 0
$paused = 0

foreach ($task in $tasks) {
    if ($released -ge $MaxRelease) {
        break
    }

    $type = Get-TaskType $task

    if ($failedCount -gt 0 -and -not (Is-RecoveryTask $task)) {
        $safeName = Sanitize-TaskName $task.Name
        Move-Item $task.FullName (Join-Path $PausedDir $safeName) -Force
        $paused += 1
        Add-TaskProcess "paused due to failed tasks: $($task.Name)"
        continue
    }

    if ($type -eq "big_change") {
        if ($MaxBigChange -le 0) {
            $safeName = Sanitize-TaskName $task.Name
            Move-Item $task.FullName (Join-Path $BlockedDir $safeName) -Force
            $blocked += 1
            Add-TaskProcess "blocked big_change task: $($task.Name)"
            continue
        }
    }

    $deps = Get-TaskDependencies $task
    if ($deps.Count -gt 0 -and -not (Test-TaskDependenciesMet $deps $DoneDir)) {
        Add-TaskProcess "blocked (deps not met): $($task.Name), deps=$($deps -join ',')"
        $blocked += 1
        continue
    }

    if ($type -eq "modify" -and $modifyReleased -ge $MaxModify) {
        continue
    }

    if ($type -eq "readonly" -and $readonlyReleased -ge $MaxReadonly) {
        continue
    }

    if ($type -eq "doc" -and $docReleased -ge $MaxDoc) {
        continue
    }

    if ($sourceDir -eq $TaskPoolDir) {
        $safeName = Sanitize-TaskName $task.Name
        Move-Item $task.FullName (Join-Path $InboxDir $safeName) -Force
    }
    $released += 1

    if ($type -eq "modify") { $modifyReleased += 1 }
    elseif ($type -eq "readonly") { $readonlyReleased += 1 }
    elseif ($type -eq "doc") { $docReleased += 1 }

    # P024: Check/summary task reminder
    if ($task.Name -match "检查|总结") {
        Write-Host "⚠ [P024] Note: Task $($task.Name) includes check/summary steps. Run full check process, do not skip!" -ForegroundColor Yellow
        Add-TaskProcess "CHECK_REMINDER: $($task.Name) includes check/summary steps"
    }

    Add-TaskProcess "released task: $($task.Name), type=$type"
}

$state = [ordered]@{
    project = $Project
    updated_at = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
    source = $sourceName
    released = $released
    paused = $paused
    blocked = $blocked
    modify_released = $modifyReleased
    readonly_released = $readonlyReleased
    doc_released = $docReleased
    failed_count = $failedCount
    running_count = $runningCount
    inbox_count_before = $inboxCount
    pool_count_before = $poolCount
}

$state | ConvertTo-Json -Depth 10 | Set-Content -Encoding UTF8 $SchedulerStatePath

Add-TaskProcess "scheduler finished: source=$sourceName released=$released paused=$paused blocked=$blocked modify=$modifyReleased readonly=$readonlyReleased doc=$docReleased"

Update-DashboardSafe

Write-Host "Smart scheduler finished." -ForegroundColor Green
Write-Host "Released: $released"
Write-Host "Paused: $paused"
Write-Host "Blocked: $blocked"
Write-Host "Modify: $modifyReleased"
Write-Host "Readonly: $readonlyReleased"
Write-Host "Doc: $docReleased"
