param(
    [Parameter(Mandatory=$true)]
    [string]$TaskFile
)

$ErrorActionPreference = "Stop"

$missingFields = @()
$warningItems = @()
$blockedItems = @()

$now = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Write-Host "[$now] ========================================"
Write-Host "[$now] validate-task.ps1 - Task file validation"
Write-Host "[$now] ========================================"

if (-not (Test-Path -LiteralPath $TaskFile)) {
    Write-Host "[$now] ERROR: File not found - $TaskFile" -ForegroundColor Red
    exit 1
}

if (-not ($TaskFile -match '\.md$')) {
    $missingFields += "File is not .md format"
}

$lines = Get-Content -LiteralPath $TaskFile -Encoding UTF8
$fileContent = $lines -join "`n"

if ($lines.Count -eq 0) {
    $missingFields += "File is empty"
}

# Section detection flags using Unicode escape for Chinese chars
$foundTitle = $false
$foundMainRole = $false
$foundCollabRole = $false
$foundPriority = $false
$foundTaskType = $false
$foundTaskLevel = $false
$foundTaskGoal = $false
$foundAllowedModify = $false
$foundForbiddenModify = $false
$foundExecSteps = $false
$foundAcceptance = $false
$foundSecurity = $false
$foundOutput = $false

# Section tracking
$insideAllowedSection = $false
$insideTaskLevelSection = $false

# Chinese keyword patterns using \uXXXX (for matching user-facing task content)
$patMainRole = "\u4E3B\u89D2\u8272"
$patCollabRole = "\u534F\u4F5C\u89D2\u8272"
$patPriority = "\u4F18\u5148\u7EA7"
$patTaskType = "\u4EFB\u52A1\u7C7B\u578B"
$patTaskLevel = "\u4EFB\u52A1\u7EA7\u522B"
$patTaskGoal = "\u4EFB\u52A1\u76EE\u6807"
$patAllowedModify = "\u5141\u8BB8\u4FEE\u6539"
$patForbiddenModify = "\u7981\u6B62\u4FEE\u6539"
$patExecSteps = "\u6267\u884C\u6B65\u9AA4"
$patAcceptance = "\u9A8C\u6536\u6807\u51C6"
$patSecurity = "\u5B89\u5168\u89C4\u5219"
$patOutput = "\u8F93\u51FA\u8981\u6C42"
$patDelete = "\u5220\u9664\u6587\u4EF6"
$patMove = "\u79FB\u52A8\u6587\u4EF6"
$patDangerous = "\u5371\u9669"

foreach ($currentLine in $lines) {
    if ($currentLine -match '^# ') { $foundTitle = $true }

    if ($currentLine -match "^## .*${patMainRole}") { $foundMainRole = $true }
    if ($currentLine -match "^## .*${patCollabRole}") { $foundCollabRole = $true }
    if ($currentLine -match "^## .*${patPriority}") { $foundPriority = $true }
    if ($currentLine -match "^## .*${patTaskType}") { $foundTaskType = $true }

    if ($currentLine -match "^## .*${patTaskLevel}") {
        $foundTaskLevel = $true
        $insideTaskLevelSection = $true
        $insideAllowedSection = $false
        continue
    }

    if ($currentLine -match "^## .*${patTaskGoal}") { $foundTaskGoal = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patAllowedModify}") { $foundAllowedModify = $true; $insideAllowedSection = $true; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patForbiddenModify}") { $foundForbiddenModify = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patExecSteps}") { $foundExecSteps = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patAcceptance}") { $foundAcceptance = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patSecurity}") { $foundSecurity = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }
    if ($currentLine -match "^## .*${patOutput}") { $foundOutput = $true; $insideAllowedSection = $false; $insideTaskLevelSection = $false; continue }

    if ($currentLine -match '^## ') {
        $insideAllowedSection = $false
        $insideTaskLevelSection = $false
    }

    # Blocked checks inside Allowed Modify section
    if ($insideAllowedSection) {
        if ($currentLine -match 'project\.godot') {
            $blockedItems += "BLOCKED: Allowed modify contains project.godot"
        }
        if ($currentLine -match $patDelete) {
            $blockedItems += "BLOCKED: Allowed modify contains delete operation"
        }
        if ($currentLine -match $patMove) {
            $blockedItems += "BLOCKED: Allowed modify contains move operation"
        }
        if ($currentLine -match 'API\s*[Kk]ey') {
            $blockedItems += "BLOCKED: Allowed modify contains API Key"
        }
    }

    # Blocked checks inside Task Level section
    if ($insideTaskLevelSection) {
        if ($currentLine -match $patDangerous) {
            $blockedItems += "BLOCKED: Task level is Dangerous"
        }
    }

    # Warning for broad paths inside Allowed Modify
    if ($insideAllowedSection) {
        if ($currentLine -match '/\*\*') { $warningItems += "WARNING: Allowed modify has broad path pattern" }
    }
}

if (-not $foundTitle) { $missingFields += "Missing # title" }
if (-not $foundMainRole) { $missingFields += "Missing ## main role" }
if (-not $foundCollabRole) { $missingFields += "Missing ## collaborator role" }
if (-not $foundPriority) { $missingFields += "Missing ## priority" }
if (-not $foundTaskType) { $missingFields += "Missing ## task type" }
if (-not $foundTaskLevel) { $missingFields += "Missing ## task level" }
if (-not $foundTaskGoal) { $missingFields += "Missing ## task goal" }
if (-not $foundAllowedModify) { $missingFields += "Missing ## allowed modify" }
if (-not $foundForbiddenModify) { $blockedItems += "BLOCKED: Missing ## forbidden modify" }
if (-not $foundExecSteps) { $missingFields += "Missing ## execution steps" }
if (-not $foundAcceptance) { $missingFields += "Missing ## acceptance criteria" }
if (-not $foundSecurity) { $blockedItems += "BLOCKED: Missing ## security rules" }
if (-not $foundOutput) { $missingFields += "Missing ## output requirements" }

Write-Host ""
Write-Host "[$now] ========== Validation Results =========="

if ($missingFields.Count -gt 0) {
    Write-Host ""
    Write-Host "[MISSING]" -ForegroundColor Red
    foreach ($item in $missingFields) { Write-Host "  - $item" -ForegroundColor Red }
}

if ($blockedItems.Count -gt 0) {
    Write-Host ""
    Write-Host "[BLOCKED]" -ForegroundColor Red
    foreach ($item in $blockedItems) { Write-Host "  - $item" -ForegroundColor Red }
}

if ($warningItems.Count -gt 0) {
    Write-Host ""
    Write-Host "[WARNING]" -ForegroundColor Yellow
    foreach ($item in $warningItems) { Write-Host "  - $item" -ForegroundColor Yellow }
}

Write-Host ""
Write-Host "[$now] ========================================"

if ($missingFields.Count -gt 0 -or $blockedItems.Count -gt 0) {
    Write-Host "[$now] RESULT: FAILED - cannot import" -ForegroundColor Red
    exit 1
} elseif ($warningItems.Count -gt 0) {
    Write-Host "[$now] RESULT: PASSED with warnings" -ForegroundColor Yellow
    exit 0
} else {
    Write-Host "[$now] RESULT: PASSED" -ForegroundColor Green
    exit 0
}