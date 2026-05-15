# ==============================
# task-analyzer.ps1
# Analyze task and output priority/risk/score
# ==============================

param(
    [string]$Project = "shengong",
    [string]$TaskFile = ""
)

if ([string]::IsNullOrWhiteSpace($TaskFile)) {
    Write-Output "TaskFile is required"
    exit 1
}

$FRAMEWORK_ROOT = "D:\auto"
$PROJECTS_ROOT = "$FRAMEWORK_ROOT\projects"

$taskPoolPath = "$PROJECTS_ROOT\$Project\task_pool\$TaskFile"
$inboxPath = "$PROJECTS_ROOT\$Project\inbox\$TaskFile"

$taskContent = ""
if (Test-Path $taskPoolPath) {
    $taskContent = Get-Content $taskPoolPath -Raw -Encoding UTF8
}
elseif (Test-Path $inboxPath) {
    $taskContent = Get-Content $inboxPath -Raw -Encoding UTF8
}
else {
    Write-Output "{""error"": ""Task file not found""}"
    exit 1
}

$contentLower = $taskContent.ToLower()

$taskType = "modify"
$riskLevel = 4
$valueScore = 7

# Match Chinese keywords: readonly, test, acceptance, check
if ($contentLower -match "只读|test|验收|检查|scan|check") {
    $taskType = "readonly"
    $riskLevel = 1
    $valueScore = 6
}
elseif ($contentLower -match "文档|记录|doc|summary") {
    $taskType = "doc"
    $riskLevel = 1
    $valueScore = 5
}
elseif ($contentLower -match "修复|fix") {
    $taskType = "fix"
    $riskLevel = 3
    $valueScore = 8
}
elseif ($contentLower -match "开发|dev|优化|optimize") {
    $taskType = "modify"
    $riskLevel = 4
    $valueScore = 7
}
elseif ($contentLower -match "大改|重构|核心系统|project.godot|refactor") {
    $taskType = "big_change"
    $riskLevel = 9
    $valueScore = 8
}

$allowAutoRelease = $true
if ($taskType -eq "big_change") {
    $allowAutoRelease = $false
}

$suggestedModel = "opencode/minimax-m2.5-free"
if ($taskType -eq "readonly") {
    $suggestedModel = "opencode/ring-2.6-1t-free"
}
elseif ($taskType -eq "doc") {
    $suggestedModel = "opencode/minimax-m2.5-free"
}

$dependencyHint = ""
if ($TaskFile -match "test" -and $TaskFile -match "P(\d+)") {
    $devTaskNum = $matches[1]
    $dependencyHint = "Test for P$devTaskNum, check if dev completed"
}

if ($TaskFile -match "fix" -and $TaskFile -match "P(\d+)") {
    $fixTaskNum = $matches[1]
    $dependencyHint = "Fix for P$fixTaskNum, check if test or failed exists"
}

$estimatedSize = "small"
if ($contentLower.Length -gt 500) {
    $estimatedSize = "medium"
}
if ($contentLower.Length -gt 2000) {
    $estimatedSize = "large"
}

$result = @{
    task_name = $TaskFile
    task_type = $taskType
    risk_level = $riskLevel
    value_score = $valueScore
    dependency_hint = $dependencyHint
    estimated_size = $estimatedSize
    allow_auto_release = $allowAutoRelease
    suggested_model = $suggestedModel
} | ConvertTo-Json -Compress

Write-Output $result