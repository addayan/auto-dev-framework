# ==============================
# model-router.ps1
# Smart model routing based on task type
# ==============================

param(
    [string]$Project = "shengong",
    [string]$TaskFile = "",
    [string]$Role = "executor"
)

$FRAMEWORK_ROOT = "D:\auto"
$PROJECTS_ROOT = "$FRAMEWORK_ROOT\projects"
$configPath = "$FRAMEWORK_ROOT\config.json"
$projectJsonPath = "$PROJECTS_ROOT\$Project\project.json"
$modelStatePath = "$PROJECTS_ROOT\$Project\model_state.json"

$config = Get-Content $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
$projectConfig = Get-Content $projectJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
$router = $config.model_router
$scheduler = $config.smart_scheduler

function Resolve-Model {
    param([string]$ModelValue)
    $isEmpty = [string]::IsNullOrWhiteSpace($ModelValue)
    $isPlaceholder = $ModelValue -eq "opencode/current" -or $ModelValue -eq "current" -or $ModelValue -eq "auto"
    if ($isEmpty -or $isPlaceholder) {
        Write-Host "Using OpenCode current default model" -ForegroundColor Cyan
        return "opencode/current"
    }
    return $ModelValue
}

if ($Role -eq "planner") {
    if (Test-Path $modelStatePath) {
        $modelState = Get-Content $modelStatePath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($modelState.planner_rate_limited -eq $true) {
            $resolved = Resolve-Model -ModelValue $router.planner_fallback
            Write-Output $resolved
            return
        }
    }
    $resolved = Resolve-Model -ModelValue $router.planner_primary
    Write-Output $resolved
    return
}

if ($Role -eq "deep") {
    $resolved = Resolve-Model -ModelValue $router.planner_deep
    Write-Output $resolved
    return
}

if ([string]::IsNullOrWhiteSpace($TaskFile)) {
    $resolved = Resolve-Model -ModelValue $router.executor_default
    Write-Output $resolved
    return
}

$taskContent = Get-Content "$PROJECTS_ROOT\$Project\task_pool\$TaskFile" -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
if (-not $taskContent) {
    $taskContent = Get-Content "$PROJECTS_ROOT\$Project\inbox\$TaskFile" -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
}

if ([string]::IsNullOrWhiteSpace($taskContent)) {
    $resolved = Resolve-Model -ModelValue $router.executor_default
    Write-Output $resolved
    return
}

$taskContentLower = $taskContent.ToLower()

# Readonly check/test/scan task detection (Chinese + English keywords)
if ($taskContentLower -match "只读检查|只读测试|只读验收|扫描|readonly|test|check|scan") {
    $resolved = Resolve-Model -ModelValue $router.executor_readonly
    Write-Output $resolved
    return
}

# Doc/summary task detection (Chinese + English keywords)
if ($taskContentLower -match "文档记录|记录规则|更新文档|文档|记录|doc|summary") {
    $resolved = Resolve-Model -ModelValue $router.executor_doc
    Write-Output $resolved
    return
}

# Small dev/fix/optimize task detection (Chinese + English keywords)
if ($taskContentLower -match "小范围开发|小范围修复|优化|修复|dev|fix|optimize|开发|修复") {
    $resolved = Resolve-Model -ModelValue $router.executor_modify
    Write-Output $resolved
    return
}

$resolved = Resolve-Model -ModelValue $router.executor_default
Write-Output $resolved
