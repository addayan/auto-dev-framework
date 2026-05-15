# ==============================
# common.ps1
# Common functions for AI AutoDev Framework
# ==============================

[Console]::OutputEncoding = [Text.Encoding]::UTF8
$FRAMEWORK_ROOT = "D:\auto"
$PROJECTS_ROOT = "$FRAMEWORK_ROOT\projects"

function Resolve-AutoPath {
    param(
        [string]$Path,
        [string]$BasePath
    )

    if ([string]::IsNullOrWhiteSpace($Path)) {
        return $null
    }

    $Path = $Path.Trim()

    if ($Path -match "^[A-Za-z]:[/\\]") {
        return [System.IO.Path]::GetFullPath($Path)
    }

    if ($null -ne $BasePath) {
        $combined = Join-Path $BasePath $Path
        return [System.IO.Path]::GetFullPath($combined)
    }

    return $Path
}

function Get-AutoProjectConfig {
    param(
        [string]$Project = "shengong"
    )

    $configPath = "$FRAMEWORK_ROOT\config.json"
    if (!(Test-Path $configPath)) {
        Write-Host "ERROR: config.json not found at $configPath" -ForegroundColor Red
        exit 1
    }

    $config = Get-Content $configPath -Raw -Encoding UTF8 | ConvertFrom-Json

    $projectJsonPath = "$PROJECTS_ROOT\$Project\project.json"
    if (!(Test-Path $projectJsonPath)) {
        Write-Host "ERROR: project.json not found at $projectJsonPath" -ForegroundColor Red
        exit 1
    }

    $projectConfig = Get-Content $projectJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json

    $projectAutoRoot = "$PROJECTS_ROOT\$Project"
    $projectRootRaw = $projectConfig.project_root

    $projectRootResolved = Resolve-AutoPath -Path $projectRootRaw -BasePath $projectAutoRoot

    if ($null -eq $projectRootResolved) {
        Write-Host "ERROR: Could not resolve project_root." -ForegroundColor Red
        Write-Host "Raw path: $projectRootRaw" -ForegroundColor Red
        Write-Host "Project auto root: $projectAutoRoot" -ForegroundColor Red
        exit 1
    }

    $dirs = @("inbox", "running", "done", "failed", "logs", "next_tasks", "reviews")
    foreach ($dir in $dirs) {
        $path = "$projectAutoRoot\$dir"
        if (!(Test-Path $path)) {
            New-Item -ItemType Directory -Force -Path $path | Out-Null
        }
    }

    $result = @{
        framework_root = $FRAMEWORK_ROOT
        project_id = $projectConfig.project_id
        project_name = $projectConfig.project_name
        project_type = $projectConfig.project_type
        project_root_raw = $projectRootRaw
        project_root = $projectRootResolved
        project_auto_root = $projectAutoRoot
        executor_model = $projectConfig.executor_model
        planner_model_fast = $projectConfig.planner_model_fast
        planner_model_deep = $projectConfig.planner_model_deep
        protected_paths = $projectConfig.protected_paths
        allow_auto_modify = $projectConfig.allow_auto_modify
        task_mode = $projectConfig.task_mode
        inbox_dir = "$projectAutoRoot\inbox"
        running_dir = "$projectAutoRoot\running"
        done_dir = "$projectAutoRoot\done"
        failed_dir = "$projectAutoRoot\failed"
        logs_dir = "$projectAutoRoot\logs"
        next_tasks_dir = "$projectAutoRoot\next_tasks"
        reviews_dir = "$projectAutoRoot\reviews"
    }

    return $result
}

function Test-RunningResidue {
    param(
        [string]$Project = "shengong"
    )

    $config = Get-AutoProjectConfig -Project $Project
    $runningDir = $config.running_dir

    if (-not $runningDir) {
        Write-Host "WARNING: running_dir not found in project config." -ForegroundColor Yellow
        return 0
    }

    if (-not (Test-Path $runningDir)) {
        return 0
    }

    $residue = Get-ChildItem -LiteralPath $runningDir -Filter "*.md" -File -ErrorAction SilentlyContinue
    $count = @($residue).Count

    if ($count -gt 0) {
        Write-Host "WARNING: Running directory has $count residual task(s):" -ForegroundColor Yellow
        foreach ($task in $residue) {
            Write-Host "  - $($task.Name)" -ForegroundColor Yellow
        }
        Write-Host "Suggest manual review or cleanup-startup to handle stale tasks." -ForegroundColor Yellow
    }

    return $count
}
