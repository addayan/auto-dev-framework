param(
    [string]$Project = "shengong",
    [Parameter(Mandatory=$true)]
    [string]$Source
)

$ErrorActionPreference = "Stop"

$autoRoot = "D:/auto"
$validateScript = Join-Path $autoRoot "scripts/validate-task.ps1"

$now = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Write-Host "[$now] ========================================"
Write-Host "[$now] import-task.ps1 - Task file importer"
Write-Host "[$now] ========================================"
Write-Host ""
Write-Host "[$now] Project: $Project"
Write-Host "[$now] Source: $Source"

if (-not (Test-Path -LiteralPath $Source)) {
    Write-Host "[$now] ERROR: Source file not found - $Source" -ForegroundColor Red
    exit 1
}

if (-not ($Source -match '\.md$')) {
    Write-Host "[$now] ERROR: Source is not a .md file" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[$now] Running validation..."

$validationOutput = & powershell -ExecutionPolicy Bypass -File $validateScript -TaskFile $Source 2>&1
$validationExitCode = $LASTEXITCODE

Write-Host ""
Write-Host "--- validation output ---"
Write-Host $validationOutput
Write-Host "-------------------------"

if ($validationExitCode -ne 0) {
    Write-Host ""
    Write-Host "[$now] ERROR: Validation failed, import aborted" -ForegroundColor Red
    Write-Host "[$now] Fix the task file and try again" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[$now] Validation passed, copying to inbox..." -ForegroundColor Green

$inboxPath = Join-Path $autoRoot "projects\$Project\inbox"
if (-not (Test-Path -LiteralPath $inboxPath)) {
    New-Item -ItemType Directory -Path $inboxPath -Force | Out-Null
    Write-Host "[$now] Created inbox: $inboxPath" -ForegroundColor Yellow
}

$fileContent = Get-Content -LiteralPath $Source -Raw -Encoding UTF8

# Unicode patterns for Chinese section headers
$patPriority = "\u4F18\u5148\u7EA7"
$patMainRole = "\u4E3B\u89D2\u8272"
$patPM = "\u9879\u76EE\u7ECF\u7406"
$patEngineer = "\u5DE5\u7A0B\u5E08"
$patStory = "\u5267\u60C5\u4E3B\u7B14"
$patTest = "\u6D4B\u8BD5\u9A8C\u6536"
$patSafe = "\u5B89\u5168\u5BA1\u67E5"
$patColon = "\uFF1A"

# Extract priority
$priority = "P2"
if ($fileContent -match "${patPriority}\s*${patColon}\s*(P[0-4])") {
    $priority = $matches[1]
}
if ($fileContent -match "${patPriority}\s*:\s*(P[0-4])") {
    $priority = $matches[1]
}

# Extract role code
$roleCode = "TASK"
if ($fileContent -match "${patMainRole}\s*${patColon}\s*${patPM}") { $roleCode = "PM" }
elseif ($fileContent -match "${patMainRole}\s*${patColon}\s*.*${patEngineer}") { $roleCode = "GODOT" }
elseif ($fileContent -match "${patMainRole}\s*${patColon}\s*${patStory}") { $roleCode = "STORY" }
elseif ($fileContent -match "${patMainRole}\s*${patColon}\s*${patTest}") { $roleCode = "TEST" }
elseif ($fileContent -match "${patMainRole}\s*${patColon}\s*${patSafe}") { $roleCode = "SAFE" }
elseif ($fileContent -match "${patMainRole}\s*:\s*${patPM}") { $roleCode = "PM" }
elseif ($fileContent -match "${patMainRole}\s*:\s*.*${patEngineer}") { $roleCode = "GODOT" }
elseif ($fileContent -match "${patMainRole}\s*:\s*${patStory}") { $roleCode = "STORY" }
elseif ($fileContent -match "${patMainRole}\s*:\s*${patTest}") { $roleCode = "TEST" }
elseif ($fileContent -match "${patMainRole}\s*:\s*${patSafe}") { $roleCode = "SAFE" }

# Extract task title
$taskTitle = "imported_task"
if ($fileContent -match '(?m)^#\s+(.+)$') {
    $rawTitle = $matches[1].Trim()
    $taskTitle = $rawTitle -replace '[\\/:*?"<>|]', '_'
    if ($taskTitle.Length -gt 30) {
        $taskTitle = $taskTitle.Substring(0, 30)
    }
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$newFileName = "${priority}_${timestamp}_${roleCode}_${taskTitle}.md"
$destPath = Join-Path $inboxPath $newFileName

if (Test-Path -LiteralPath $destPath) {
    $timestamp2 = Get-Date -Format "yyyyMMdd_HHmmss"
    $newFileName = "${priority}_${timestamp2}_${roleCode}_${taskTitle}.md"
    $destPath = Join-Path $inboxPath $newFileName
}

Copy-Item -LiteralPath $Source -Destination $destPath -Force

Write-Host ""
Write-Host "[$now] ========================================"
Write-Host "[$now] IMPORT SUCCESS" -ForegroundColor Green
Write-Host "[$now] ========================================"
Write-Host "[$now] Project: $Project"
Write-Host "[$now] Source: $Source"
Write-Host "[$now] Destination: $destPath"

exit 0