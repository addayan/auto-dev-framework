param(
    [string]$Project = "shengong",
    [int]$MaxTasks = 1,
    [int]$SleepSeconds = 30,
    [switch]$LowMemoryMode,
    [switch]$DryRun,
    [int]$TimeoutSeconds = 600,
    [string]$Model = "",
    [string]$Variant = "",
    [switch]$NoReviewOnFailure
)

$ErrorActionPreference = "Stop"
$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$autoRoot = "D:\auto"
$projectRoot = Join-Path $autoRoot "projects\$Project"
$configPath = Join-Path $autoRoot "config.json"

# --- Stable Mode Check ---
$stableModeEnabled = $false
if (Test-Path -LiteralPath $configPath) {
    try {
        $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($config.stable_mode -and $config.stable_mode.enabled -eq $true) {
            $stableModeEnabled = $true
        }
    } catch {}
}

if ($stableModeEnabled) {
    # Cap MaxTasks
    if ($MaxTasks -gt 5) {
        $MaxTasks = 5
        Write-Host "Stable mode: max 5 tasks per run." -ForegroundColor Yellow
    } elseif ($MaxTasks -gt 1 -and ($MaxTasks -ne 3 -and $MaxTasks -ne 5)) {
        $MaxTasks = 1
        Write-Host "Stable mode: default max 1 task. Allowed values: 1, 3, 5." -ForegroundColor Yellow
    }
}

# --- Check running directory for residual tasks ---
$runningDir = Join-Path $projectRoot "running"
if (Test-Path -LiteralPath $runningDir) {
    $runningFiles = Get-ChildItem -LiteralPath $runningDir -File -Filter "*.md" -ErrorAction SilentlyContinue
    if ($runningFiles -and $runningFiles.Count -gt 0) {
        Write-Host "Residual tasks found in running. Please handle manually." -ForegroundColor Red
        Write-Host "Residual files:" -ForegroundColor Yellow
        foreach ($f in $runningFiles) {
            Write-Host "  - $($f.Name)" -ForegroundColor Yellow
        }
        exit 1
    }
}

# Load default model from config.json if not explicitly provided
$useOpenCodeCurrent = $false
if ([string]::IsNullOrWhiteSpace($Model) -and (Test-Path -LiteralPath $configPath)) {
    try {
        $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($config.use_opencode_current_model -eq $true) {
            $useOpenCodeCurrent = $true
        } elseif ($config.default_executor_model) {
            $Model = $config.default_executor_model
            if ($Model -eq "opencode/current" -or $Model -eq "current" -or $Model -eq "auto") {
                $useOpenCodeCurrent = $true
                $Model = ""
            }
        }
    } catch {
        Write-Host "WARNING: Failed to read config.json, using default model." -ForegroundColor Yellow
    }
}
if (-not $useOpenCodeCurrent) {
    if ([string]::IsNullOrWhiteSpace($Model)) {
        $useOpenCodeCurrent = $true
    } elseif ($Model -eq "opencode/current" -or $Model -eq "current" -or $Model -eq "auto") {
        $useOpenCodeCurrent = $true
        $Model = ""
    }
}
if ($useOpenCodeCurrent) {
    Write-Host "Using OpenCode current default model" -ForegroundColor Cyan
    $Model = ""
    $Variant = ""
}

$inboxDir = Join-Path $projectRoot "inbox"
$doneDir = Join-Path $projectRoot "done"
$failedDir = Join-Path $projectRoot "failed"
$reviewsDir = Join-Path $projectRoot "reviews"
$logsDir = Join-Path $projectRoot "logs"
$lockFile = Join-Path $projectRoot "worker.lock"
$promptDir = $logsDir

function Ensure-Dir($path) {
    if (-not (Test-Path -LiteralPath $path)) {
        New-Item -ItemType Directory -Path $path | Out-Null
    }
}

function Get-SafeFileName($name) {
    $safe = $name -replace '[\\/:*?"<>|]', '_'
    if ($safe.Length -gt 80) {
        $safe = $safe.Substring(0, 80)
    }
    return $safe
}

function Write-Log($path, $text) {
    $time = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Add-Content -LiteralPath $path -Value "[$time] $text" -Encoding UTF8
}

function Write-Checkpoint($logFile, $stage, $status, $detail) {
    $msg = "CHECKPOINT stage=$stage status=$status detail=$detail"
    Write-Log $logFile $msg
}

function Get-FailedPath($failedDir, $baseName) {
    $path = Join-Path $failedDir $baseName
    if (-not (Test-Path -LiteralPath $path)) {
        return $path
    }
    $ts = Get-Date -Format "yyyyMMdd_HHmmss"
    $nameNoExt = [System.IO.Path]::GetFileNameWithoutExtension($baseName)
    $ext = [System.IO.Path]::GetExtension($baseName)
    return Join-Path $failedDir "${nameNoExt}_failed_${ts}${ext}"
}

function New-ReviewTask($originalPath, $workerLogFile, $reviewsDir, $exitCode) {
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension((Split-Path $originalPath -Leaf))
    if ($baseName -match "^REVIEW_") {
        Write-Log $workerLogFile "Skip REVIEW for REVIEW task: $baseName"
        return $null
    }
    $reviewName = "REVIEW_${baseName}.md"
    $reviewPath = Join-Path $reviewsDir $reviewName

    $originalContent = "(task file not available)"
    if (Test-Path -LiteralPath $originalPath -ErrorAction SilentlyContinue) {
        try {
            $originalContent = Get-Content -LiteralPath $originalPath -Raw -Encoding UTF8
        } catch {
            $originalContent = "(failed to read task content)"
        }
    }

    $reviewContent = @"
# REVIEW: $baseName

> Auto-generated review task
> Original task: $baseName
> Failure time: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
> Exit code: $exitCode

## Failure log path
$workerLogFile

## Original task content
$originalContent

## Review requirements
1. Analyze why the task failed
2. Propose a fix plan
3. Create fix tasks to inbox if needed
"@

    Set-Content -LiteralPath $reviewPath -Value $reviewContent -Encoding UTF8
    Write-Log $workerLogFile "Review task created: $reviewPath (reviews dir, not inbox)"
    return $reviewPath
}

Ensure-Dir $inboxDir
Ensure-Dir $runningDir
Ensure-Dir $doneDir
Ensure-Dir $failedDir
Ensure-Dir $reviewsDir
Ensure-Dir $logsDir

$runId = Get-Date -Format "yyyyMMdd_HHmmss"
$logFile = Join-Path $logsDir "worker_$runId.log"

if (-not (Test-Path -LiteralPath $projectRoot)) {
    Write-Host "Project root not found: $projectRoot"
    exit 1
}

# Prevent multiple workers
if (Test-Path -LiteralPath $lockFile) {
    try {
        $lockContent = Get-Content -LiteralPath $lockFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $oldPid = [int]$lockContent.pid
        $oldProcess = Get-Process -Id $oldPid -ErrorAction SilentlyContinue

        if ($oldProcess) {
            Write-Host "Worker is already running. PID: $oldPid"
            Write-Host "Stop it first before starting another worker."
            Write-Log $logFile "Worker already running. PID=$oldPid. Exiting."
            exit 1
        } else {
            Write-Host "Found stale worker.lock. Removing stale lock."
            Write-Log $logFile "Stale worker.lock (PID=$oldPid, process not found). Removing lock."
            Remove-Item -LiteralPath $lockFile -Force
        }
    } catch {
        Write-Host "Found unreadable worker.lock. Removing it after process check failed."
        Write-Log $logFile "Unreadable worker.lock encountered. Removing it."
        Remove-Item -LiteralPath $lockFile -Force
    }
}

$lockData = @{
    pid = $PID
    project = $Project
    started_at = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    max_tasks = $MaxTasks
    low_memory_mode = [bool]$LowMemoryMode
    dry_run = [bool]$DryRun
    no_review_on_failure = [bool]$NoReviewOnFailure
    model = if ($useOpenCodeCurrent) { "opencode/current" } else { $Model }
    variant = $Variant
    use_opencode_current_model = $useOpenCodeCurrent
} | ConvertTo-Json

Set-Content -LiteralPath $lockFile -Value $lockData -Encoding UTF8

# Check opencode availability
$opencodeAvailable = $true
try {
    $null = Get-Command opencode -ErrorAction Stop
} catch {
    $opencodeAvailable = $false
    Write-Host "WARNING: opencode command not found on PATH." -ForegroundColor Yellow
    Write-Host "  Worker will fail when trying to execute tasks." -ForegroundColor Yellow
    Write-Host "  Install opencode or add it to PATH." -ForegroundColor Yellow
}

$promptFile = Join-Path $promptDir "prompt_$runId.txt"

Write-Host "========================================"
Write-Host "AI AutoDev Worker started"
Write-Host "Project: $Project"
Write-Host "MaxTasks: $MaxTasks"
Write-Host "SleepSeconds: $SleepSeconds"
Write-Host "LowMemoryMode: $([bool]$LowMemoryMode)"
Write-Host "DryRun: $([bool]$DryRun)"
if ($useOpenCodeCurrent) {
    Write-Host "Model: OpenCode current default model"
} else {
    Write-Host "Model: $Model"
}
Write-Host "Variant: $Variant"
Write-Host "TimeoutSeconds: $TimeoutSeconds"
Write-Host "Log: $logFile"
Write-Host "Prompt: $promptFile"
Write-Host "OpenCode available: $opencodeAvailable"
if ($stableModeEnabled) {
    Write-Host "Stable Mode: ON" -ForegroundColor Green
}
Write-Host "========================================"

Write-Log $logFile "Worker started."
Write-Log $logFile "Project root: $projectRoot"
Write-Log $logFile "Auto root: $autoRoot"
Write-Log $logFile "OpenCode available: $opencodeAvailable"
Write-Log $logFile "Stable mode: $stableModeEnabled"
if ($useOpenCodeCurrent) {
    Write-Log $logFile "Model: OpenCode current default model (skip --model)"
} else {
    Write-Log $logFile "Model: $Model"
}
Write-Log $logFile "Variant: $Variant"
Write-Log $logFile "TimeoutSeconds: $TimeoutSeconds"
Write-Log $logFile "Prompt file: $promptFile"

try {
    $taskCounter = 0

    while ($taskCounter -lt $MaxTasks) {
        Write-Checkpoint $logFile "scan-inbox" "start" ""
        $task = Get-ChildItem -LiteralPath $inboxDir -File -Filter "*.md" -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime |
            Select-Object -First 1

        if (-not $task) {
            Write-Host "No task found in inbox."
            Write-Log $logFile "No task found in inbox."
            Write-Checkpoint $logFile "scan-inbox" "empty" ""
            break
        }
        Write-Checkpoint $logFile "scan-inbox" "found" $task.Name

        $taskCounter++
        $safeName = Get-SafeFileName $task.Name
        $runningPath = Join-Path $runningDir $safeName

        Write-Host ""
        Write-Host "Processing task $taskCounter / $MaxTasks"
        Write-Host "Task: $($task.Name)"

        Write-Log $logFile "Task picked: $($task.FullName)"

        if ($DryRun) {
            Write-Host "[DRY RUN] Would process task: $($task.Name)" -ForegroundColor Cyan
            Write-Host "[DRY RUN] Would move to: $runningPath"
            if ($useOpenCodeCurrent) {
                Write-Host "[DRY RUN] Would call: opencode run `"<instruction>`" -f `"<promptFile>`" (using OpenCode current default model)" -ForegroundColor Cyan
            } else {
                Write-Host "[DRY RUN] Would call: opencode run `"<instruction>`" -f `"<promptFile>`" --model $Model --variant $Variant"
            }
            Write-Host "[DRY RUN] No files will be moved."
            Write-Log $logFile "[DRY RUN] Would process: $($task.Name)"
            if ($useOpenCodeCurrent) {
                Write-Log $logFile "[DRY RUN] Model: OpenCode current default model (skip --model)"
            } else {
                Write-Log $logFile "[DRY RUN] Model: $Model, Variant: $Variant"
            }
            Write-Log $logFile "[DRY RUN] Task stays in inbox."
            $taskCounter++
            continue
        }

        # Step 1: move to running
        Write-Checkpoint $logFile "move-to-running" "start" $task.Name
        try {
            Move-Item -LiteralPath $task.FullName -Destination $runningPath -Force
            Write-Log $logFile "Moved to running: $runningPath"
            Write-Checkpoint $logFile "move-to-running" "ok" $runningPath
        } catch {
            $errMsg = "Move to running failed: $($_.Exception.Message)"
            Write-Log $logFile $errMsg
            Write-Checkpoint $logFile "move-to-running" "failed" $errMsg
            throw
        }

        # Step 2: read task content
        Write-Checkpoint $logFile "read-task" "start" $runningPath
        $taskText = ""
        try {
            $taskText = Get-Content -LiteralPath $runningPath -Raw -Encoding UTF8
            Write-Checkpoint $logFile "read-task" "ok" "length=$($taskText.Length)"
        } catch {
            $errMsg = "Read task content failed: $($_.Exception.Message)"
            Write-Log $logFile $errMsg
            Write-Checkpoint $logFile "read-task" "failed" $errMsg
            throw
        }

        # Step 3: save prompt to file
        Write-Checkpoint $logFile "save-prompt" "start" $promptFile
        $promptContent = @"
You are OpenCode running inside the AI AutoDev framework.

Follow this task file strictly.

Important rules:
1. Only do what the task file says.
2. Respect "Allowed changes" and "Forbidden changes".
3. Do not delete files unless the task explicitly allows it.
4. Do not move files unless the task explicitly allows it.
5. Do not write API keys or secrets.
6. Do not start another worker.
7. Do not run unrelated tasks from inbox.
8. If the task is unsafe, stop and explain why.
9. At the end, summarize changed files and test steps.

AutoDev root:
D:/auto

Current project:
$Project

Low memory mode:
$([bool]$LowMemoryMode)

Task file:
$runningPath

Task content:
$taskText
"@
        try {
            Set-Content -LiteralPath $promptFile -Value $promptContent -Encoding UTF8
            Write-Log $logFile "Prompt saved to: $promptFile"
            Write-Checkpoint $logFile "save-prompt" "ok" $promptFile
        } catch {
            Write-Log $logFile "Save prompt failed: $($_.Exception.Message)"
            Write-Checkpoint $logFile "save-prompt" "failed" "using inline prompt"
        }

        # Step 4: call opencode run with -f after message
        Push-Location $autoRoot
        $exitCode = -1
        $opencodeStdout = ""
        $opencodeStderr = ""
        $startTime = Get-Date
        $timedOut = $false

        try {
            $taskMessage = "Read the attached task file and execute it strictly. Output a change report when done."

            # Build argument array
            $opencodeArgs = New-Object System.Collections.Generic.List[string]
            $opencodeArgs.Add("run")
            if (-not $useOpenCodeCurrent -and -not [string]::IsNullOrWhiteSpace($Model)) {
                $opencodeArgs.Add("--model")
                $opencodeArgs.Add($Model)
            }
            if (-not [string]::IsNullOrWhiteSpace($Variant)) {
                $opencodeArgs.Add("--variant")
                $opencodeArgs.Add($Variant)
            }
            $opencodeArgs.Add($taskMessage)
            $opencodeArgs.Add("-f")
            $opencodeArgs.Add($promptFile)

            Write-Log $logFile "Starting opencode run."
            Write-Log $logFile "Current directory: $(Get-Location)"
            Write-Log $logFile "Running: opencode run `"<instruction>`" -f `"<promptFile>`""

            $opencodeExe = "C:\Users\adday\AppData\Roaming\npm\opencode.cmd"
            Write-Checkpoint $logFile "opencode-run-start" "start" "pid=$PID"

            $procInfo = New-Object System.Diagnostics.ProcessStartInfo
            $procInfo.FileName = $opencodeExe
            $procInfo.Arguments = $opencodeArgs.ToArray()
            $procInfo.RedirectStandardOutput = $true
            $procInfo.RedirectStandardError = $true
            $procInfo.UseShellExecute = $false
            $procInfo.CreateNoWindow = $true
            $procInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
            $procInfo.StandardErrorEncoding = [Text.Encoding]::UTF8

            $process = New-Object System.Diagnostics.Process
            $process.StartInfo = $procInfo
            $process.Start() | Out-Null
            $procPid = $process.Id
            Write-Log $logFile "OpenCode process started. PID=$procPid"

            # Async read to prevent deadlock with large output
            $stdoutBuilder = New-Object System.Text.StringBuilder
            $stderrBuilder = New-Object System.Text.StringBuilder

            $stdoutEvent = Register-ObjectEvent -InputObject $process -EventName OutputDataReceived -Action {
                param($sender, $e)
                if ($e.Data) {
                    $sender.SynchronizingObject = $null
                    [System.Threading.Thread]::MemoryBarrier()
                    $stdoutBuilder.AppendLine($e.Data) | Out-Null
                }
            } -MessageData $stdoutBuilder 2>$null

            $stderrEvent = Register-ObjectEvent -InputObject $process -EventName ErrorDataReceived -Action {
                param($sender, $e)
                if ($e.Data) {
                    $stderrBuilder.AppendLine($e.Data) | Out-Null
                }
            } -MessageData $stderrBuilder 2>$null

            $process.BeginOutputReadLine()
            $process.BeginErrorReadLine()

            $completed = $false
            if ($TimeoutSeconds -gt 0) {
                $completed = $process.WaitForExit($TimeoutSeconds * 1000)
                if (-not $completed) {
                    $timedOut = $true
                    Write-Log $logFile "OpenCode timeout after $($TimeoutSeconds)s, killing process (PID=$procPid)..."
                    Write-Host "OpenCode timed out, terminating..." -ForegroundColor Red
                    try {
                        $process.Kill()
                        $process.WaitForExit(5000)
                        Write-Log $logFile "Killed timed-out process (PID=$procPid)"
                    } catch {
                        Write-Log $logFile "Failed to kill process: $($_.Exception.Message)"
                    }
                }
            } else {
                $process.WaitForExit()
                $completed = $true
            }

            # Allow async events to complete
            $process.WaitForExit(2000) | Out-Null

            # Unsubscribe events
            try { Unregister-Event -SourceIdentifier $stdoutEvent.Name -ErrorAction SilentlyContinue } catch {}
            try { Unregister-Event -SourceIdentifier $stderrEvent.Name -ErrorAction SilentlyContinue } catch {}

            $opencodeStdout = $stdoutBuilder.ToString()
            $opencodeStderr = $stderrBuilder.ToString()
            if (-not $timedOut) {
                $exitCode = $process.ExitCode
            } else {
                $exitCode = -2
            }

            $endTime = Get-Date
            $durationSeconds = [math]::Round(($endTime - $startTime).TotalSeconds, 1)

            $process.Dispose()

            Write-Checkpoint $logFile "opencode-run-exit" "exit" "exitCode=$exitCode timedOut=$timedOut durationSeconds=$durationSeconds"
            Write-Log $logFile "OpenCode exit code: $exitCode, timedOut: $timedOut, duration: ${durationSeconds}s"

        } catch {
            $exitCode = -1
            $endTime = Get-Date
            $durationSeconds = [math]::Round(($endTime - $startTime).TotalSeconds, 1)
            $errMsg = "opencode run threw exception: $($_.Exception.Message)"
            Write-Log $logFile $errMsg
            Write-Log $logFile "Exception type: $($_.Exception.GetType().FullName)"
            Write-Log $logFile "Script stack: $($_.ScriptStackTrace)"
            Write-Checkpoint $logFile "opencode-run-exit" "exception" "exitCode=$exitCode error=$errMsg durationSeconds=$durationSeconds"
        }

        # Log stdout/stderr to worker log
        if (-not [string]::IsNullOrWhiteSpace($opencodeStdout)) {
            Write-Checkpoint $logFile "opencode-stdout" "captured" "length=$($opencodeStdout.Length)"
            Add-Content -LiteralPath $logFile -Value "===== OPENCODE OUTPUT BEGIN =====" -Encoding UTF8
            Add-Content -LiteralPath $logFile -Value $opencodeStdout.Trim()
            Add-Content -LiteralPath $logFile -Value "===== OPENCODE OUTPUT END =====" -Encoding UTF8
        } else {
            Write-Checkpoint $logFile "opencode-stdout" "empty" ""
            if ($exitCode -ne 0) {
                Write-Log $logFile "WARNING: OpenCode stdout is empty. Exit code: $exitCode"
            }
        }

        if (-not [string]::IsNullOrWhiteSpace($opencodeStderr)) {
            Write-Checkpoint $logFile "opencode-stderr" "captured" "length=$($opencodeStderr.Length)"
            Add-Content -LiteralPath $logFile -Value "===== OPENCODE STDERR BEGIN =====" -Encoding UTF8
            Add-Content -LiteralPath $logFile -Value $opencodeStderr.Trim()
            Add-Content -LiteralPath $logFile -Value "===== OPENCODE STDERR END =====" -Encoding UTF8

            if ($opencodeStderr -match 'File not found: Execute') {
                Write-Log $logFile "OpenCode argument format error. Check -f file attachment usage."
            }

            # Rate limit retry logic
            if ($exitCode -ne 0 -and $opencodeStderr -match '429|rate limit|rate_limited|quota') {
                Write-Log $logFile "Rate limit detected in OpenCode output."
            }
        } else {
            Write-Checkpoint $logFile "opencode-stderr" "empty" ""
        }

        Pop-Location

        # --- Precise permission failure detection ---
        # Only match OpenCode's native tool failure lines, not historical log content.
        function Test-RealPermissionFailure {
            param([string]$Output)
            if ([string]::IsNullOrWhiteSpace($Output)) { return $false }
            $lines = $Output -split "`n"
            $foundAutoRejecting = $false
            $foundPermissionContext = $false
            $crossLineTriggered = $false
            foreach ($line in $lines) {
                $t = $line.Trim()
                if ([string]::IsNullOrWhiteSpace($t)) { continue }
                # 1. Line starts with "! permission requested:"
                if ($t -match '^! permission requested:') { return $true }
                # 2. Line starts with ✗ Read / ✗ Write / ✗ Edit (OpenCode tool failure glyphs)
                if ($t -match '^[✗×✕] (Read|Write|Edit) ') { return $true }
                # 3. Line contains exact rejection message
                if ($t -match "Error: The user rejected permission to use this specific tool call\.") { return $true }
                # 4. "File not found: Execute" indicates format error
                if ($t -match 'File not found: Execute') { return $true }
                # 5. auto-rejecting with permission context in same line
                if ($t -match 'auto-rejecting' -and $t -match 'permission requested|The user rejected permission') { return $true }
                # Track adjacent pair for cross-line auto-rejecting detection
                if ($t -match 'auto-rejecting') { $foundAutoRejecting = $true }
                if ($foundAutoRejecting -and $t -match 'permission requested|The user rejected permission') { $crossLineTriggered = $true }
            }
            if ($foundAutoRejecting -and $crossLineTriggered) { return $true }
            return $false
        }

        $hasRealPermissionFail = $false
        if ($exitCode -eq 0) {
            $hasRealPermissionFail = (Test-RealPermissionFailure $opencodeStderr) -or (Test-RealPermissionFailure $opencodeStdout)
        }

        if ($hasRealPermissionFail) {
            Write-Log $logFile "Permission failure detected in this run. Task marked as failed."
            Write-Checkpoint $logFile "opencode-run-exit" "overridden" "exitCode=0→-3 reason=real_permission_failure"
            $exitCode = -3
        } elseif ($exitCode -eq 0) {
            $combinedOutput = "$opencodeStdout $opencodeStderr"
            $hasHistoryKeywords = ($combinedOutput -match 'auto-rejecting|permission denied|permission requested|The user rejected permission|external_directory')
            if ($hasHistoryKeywords) {
                Write-Log $logFile "Permission keywords found in historical logs, but no failure in this run. Using exitCode."
            }
        }

        # Step 5: move to done or failed
        Write-Checkpoint $logFile "result" "start" "exitcode=$exitCode"
        if ($exitCode -eq 0) {
            $donePath = Join-Path $doneDir $safeName
            try {
                Move-Item -LiteralPath $runningPath -Destination $donePath -Force
                Write-Host "Task completed: $safeName"
                Write-Log $logFile "Task completed. Moved to done: $donePath"
                Write-Checkpoint $logFile "move-to-done" "ok" $donePath
            } catch {
                $errMsg = "Move to done failed: $($_.Exception.Message)"
                Write-Log $logFile $errMsg
                Write-Checkpoint $logFile "move-to-done" "failed" $errMsg
                throw
            }
        } else {
            $failedPath = Get-FailedPath $failedDir $safeName
            try {
                Move-Item -LiteralPath $runningPath -Destination $failedPath -Force
                Write-Host "Task failed: $safeName"
                Write-Host "Check log: $logFile"
                Write-Log $logFile "Task failed. Exit code: $exitCode. Moved to failed: $failedPath"
                Write-Checkpoint $logFile "move-to-failed" "ok" $failedPath
                if (-not $NoReviewOnFailure) {
                    # REVIEW task always goes to reviews dir in stable mode
                    New-ReviewTask -originalPath $failedPath -workerLogFile $logFile -reviewsDir $reviewsDir -exitCode $exitCode
                } else {
                    Write-Log $logFile "NoReviewOnFailure set: skipping REVIEW task creation"
                }
            } catch {
                $errMsg = "Move to failed failed: $($_.Exception.Message)"
                Write-Log $logFile $errMsg
                Write-Checkpoint $logFile "move-to-failed" "failed" $errMsg
                throw
            }
        }

        if ($taskCounter -lt $MaxTasks) {
            Write-Host "Sleeping $SleepSeconds seconds..."
            Start-Sleep -Seconds $SleepSeconds
        }
    }
}
catch {
    $errMsg = "Unknown error"
    $errType = ""
    $errStack = ""
    $errPos = ""
    if ($_) {
        $errMsg = $_.Exception.Message
        $errType = $_.Exception.GetType().FullName
        try { $errStack = $_.ScriptStackTrace } catch { $errStack = "unavailable" }
        try { $errPos = $_.InvocationInfo.PositionMessage } catch { $errPos = "unavailable" }
    }
    if ([string]::IsNullOrWhiteSpace($errMsg)) { $errMsg = "Unknown error (empty message)" }

    Write-Host "Worker error:" -ForegroundColor Red
    Write-Host "  Message: $errMsg" -ForegroundColor Red
    Write-Host "  Type: $errType" -ForegroundColor Red
    Write-Host "  See log for full details."

    Write-Log $logFile "===== WORKER ERROR ====="
    Write-Log $logFile "Error message: $errMsg"
    Write-Log $logFile "Error type: $errType"
    Write-Log $logFile "Script stack: $errStack"
    Write-Log $logFile "Position: $errPos"
    Write-Log $logFile "LASTEXITCODE: $LASTEXITCODE"
    Write-Log $logFile "Current task counter: $taskCounter"
    if (Test-Path -LiteralPath $runningPath -ErrorAction SilentlyContinue) {
        Write-Log $logFile "Task still in running: $runningPath"
    }

    # If task is stuck in running, move to failed
    if (($null -ne $runningPath) -and (Test-Path -LiteralPath $runningPath -ErrorAction SilentlyContinue)) {
        try {
            $failedPath = Get-FailedPath $failedDir (Split-Path $runningPath -Leaf)
            Move-Item -LiteralPath $runningPath -Destination $failedPath -Force -ErrorAction SilentlyContinue
            Write-Log $logFile "Rescued task to failed: $failedPath"
            Write-Host "  Task rescued to failed." -ForegroundColor Yellow
            if (-not $NoReviewOnFailure) {
                New-ReviewTask -originalPath $failedPath -workerLogFile $logFile -reviewsDir $reviewsDir -exitCode $exitCode
            }
        } catch {
            Write-Log $logFile "Rescue to failed also failed: $($_.Exception.Message)"
        }
    }

    exit 1
}
finally {
    if (Test-Path -LiteralPath $lockFile) {
        Remove-Item -LiteralPath $lockFile -Force
        Write-Log $logFile "Lock released."
        Write-Checkpoint $logFile "release-lock" "ok" $lockFile
    }
    Write-Log $logFile "Worker stopped."
    Write-Host ""
    Write-Host "Worker stopped."
}
