# ==============================
# planner.ps1
# Plan next task for specified project with smart model routing
# ==============================

param(
    [string]$Project = "shengong"
)

. "$PSScriptRoot\common.ps1"
$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$config = Get-AutoProjectConfig -Project $Project
$projectRoot = $config.project_auto_root

$plannerLog = "$($config.logs_dir)\planner.log"
$modelStatePath = "$projectRoot\model_state.json"

function Write-PlannerLog {
    param([string]$Message)
    $time = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "[$time] [$Project] $Message"
    Write-Host $line
    Add-Content -Encoding UTF8 -Path $plannerLog -Value $line
}

$model = & "$PSScriptRoot\model-router.ps1" -Project $Project -Role planner
$useOpenCodeCurrent = ($model -eq "opencode/current")
if ($useOpenCodeCurrent) {
    Write-PlannerLog "Using planner model: OpenCode current default model"
} else {
    Write-PlannerLog "Using planner model: $model"
}

if (Test-Path $modelStatePath) {
    $modelState = Get-Content $modelStatePath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($modelState.planner_rate_limited -eq $true) {
        Write-PlannerLog "Planner rate limited detected, using fallback model"
    }
}

$latestLog = Get-ChildItem $config.logs_dir -Filter "run_*.log" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if ($null -eq $latestLog) {
    Write-PlannerLog "No run log found, generating initial task"
}

$time = Get-Date -Format "yyyyMMdd_HHmmss"
$nextFile = "$($config.next_tasks_dir)\next_$time.md"
$reviewFile = "$($config.reviews_dir)\planner_review_$time.md"

$logTail = ""
if ($null -ne $latestLog) {
    $logTail = Get-Content $latestLog.FullName -Tail 120 -Encoding UTF8 | Out-String
}

$workerLogPath = "$($config.logs_dir)\worker.log"
$workerTail = ""
if (Test-Path $workerLogPath) {
    $workerTail = Get-Content $workerLogPath -Tail 40 -Encoding UTF8 | Out-String
}

$done = Get-ChildItem $config.done_dir -Filter "*.md" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 5 Name, LastWriteTime |
    Out-String

$failed = Get-ChildItem $config.failed_dir -Filter "*.md" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 5 Name, LastWriteTime |
    Out-String

$inbox = Get-ChildItem $config.inbox_dir -Filter "*.md" -ErrorAction SilentlyContinue |
    Select-Object -First 5 Name, LastWriteTime |
    Out-String

$running = Get-ChildItem $config.running_dir -Filter "*.md" -ErrorAction SilentlyContinue |
    Select-Object -First 5 Name, LastWriteTime |
    Out-String

$plannerModelDisplay = if ($useOpenCodeCurrent) { "OpenCode current default model" } else { $model }

$prompt = @"
You are planner for AI AutoDev Framework with smart scheduling.

【Project Info】
- Name: AI AutoDev Framework (AUTO系统)
- Type: automation_framework
- Root: D:/auto
- Framework Scripts: D:/auto/scripts/
- Planner Model: $plannerModelDisplay

IMPORTANT: The current focus is on the AUTO system itself (D:/auto), NOT the game project.
Do NOT explore or generate tasks for the game project directory.

【Current Status】
- Inbox: $inbox
- Running: $running
- Done (last 5): $done
- Failed (last 5): $failed

【Worker Log Tail】
$workerTail

【Latest Run Log Tail (max 120 lines)]
$logTail

【Your Role】
1. Generate only 1 immediate execution task.
2. Do NOT generate multiple candidate tasks.
3. Do NOT generate large tasks.
4. Output task to next_tasks, NOT directly to inbox.
5. If batch tasks needed, put into task_pool.
6. Focus on optimizing the AUTO framework (D:\rpg\auto). Find and fix issues in the worker, planner, scheduler, and loop scripts.
7. If something cannot be optimized, note it in the task and move on.

Output format:

# Task

Filename:
Pxxx_task_name.md

Content:
[Task content - one task only, keep small]

【Final Rule】
In final summary phase, do NOT call any tools.
"@

$prompt | Set-Content -Encoding UTF8 $reviewFile -ErrorAction SilentlyContinue

if ($useOpenCodeCurrent) {
    Write-PlannerLog "Planner started. Model: OpenCode current default model"
} else {
    Write-PlannerLog "Planner started. Model: $model"
}

try {
    "" | Set-Content -Encoding UTF8 $nextFile -ErrorAction SilentlyContinue

    $plannerMsg = "You are a project planner. Read the attached context file and generate exactly ONE small task in this format:

Filename: PXXX_task_name.md

Content: [full task markdown with all sections]

Output ONLY the Filename: and Content: sections. No extra text."

    $promptFile = "$($config.logs_dir)\planner_prompt_$time.txt"

    $fullPrompt = "$plannerMsg`n`n$prompt"
    $fullPrompt | Set-Content -Encoding UTF8 -Path $promptFile -ErrorAction SilentlyContinue

    Push-Location $FRAMEWORK_ROOT
    $stderrFile = "$($config.logs_dir)\planner_stderr_$time.log"
    if ($useOpenCodeCurrent) {
        & opencode run "Read the attached file and execute it strictly. Output a change report when done." -f $promptFile 2>$stderrFile | ForEach-Object {
            $line = $_.ToString()
            $clean = $line -replace '\x1b\[[0-9;]*[a-zA-Z]', ''
            if (-not [string]::IsNullOrWhiteSpace($clean)) {
                Write-Host $clean
                Add-Content -Encoding UTF8 -Path $nextFile -Value $clean -ErrorAction SilentlyContinue
            }
        }
    } else {
        & opencode run --model $model "Read the attached file and execute it strictly. Output a change report when done." -f $promptFile 2>$stderrFile | ForEach-Object {
            $line = $_.ToString()
            $clean = $line -replace '\x1b\[[0-9;]*[a-zA-Z]', ''
            if (-not [string]::IsNullOrWhiteSpace($clean)) {
                Write-Host $clean
                Add-Content -Encoding UTF8 -Path $nextFile -Value $clean -ErrorAction SilentlyContinue
            }
        }
    }
    Remove-Item $stderrFile -Force -ErrorAction SilentlyContinue

    $content = Get-Content -LiteralPath $nextFile -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    if ([string]::IsNullOrWhiteSpace($content)) {
        Write-PlannerLog "Next task empty."
    } else {
        Write-PlannerLog "Next task generated: $nextFile ($($content.Length) bytes)"
    }

    if (Test-Path $promptFile) {
        Remove-Item $promptFile -Force -ErrorAction SilentlyContinue
    }
}
catch {
    Write-PlannerLog "Planner failed: $_"
}
