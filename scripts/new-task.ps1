# ==============================
# new-task.ps1
# Create a new task for specified project
# ==============================

param(
    [string]$Project = "shengong",
    [string]$Name = ""
)

. "$PSScriptRoot\common.ps1"

$config = Get-AutoProjectConfig -Project $Project

$inboxDir = $config.inbox_dir

if ([string]::IsNullOrWhiteSpace($Name)) {
    $time = Get-Date -Format "yyyyMMdd_HHmmss"
    $Name = "task_$time.md"
}

$taskPath = "$inboxDir\$Name"

if (Test-Path $taskPath) {
    $time = Get-Date -Format "yyyyMMdd_HHmmss"
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($Name)
    $ext = [System.IO.Path]::GetExtension($Name)
    $Name = "${baseName}_${time}${ext}"
    $taskPath = "$inboxDir\$Name"
}

$clipboard = Get-Clipboard -TextFormatType Text -ErrorAction SilentlyContinue

if ([string]::IsNullOrWhiteSpace($clipboard)) {
    Write-Host "WARNING: Clipboard is empty. Creating empty task file." -ForegroundColor Yellow
    $content = "# New Task`n`n[TODO: Add task content]"
}
else {
    $content = $clipboard
}

$content | Set-Content -Encoding UTF8 $taskPath

Write-Host "Task created: $taskPath" -ForegroundColor Green
Write-Host "Project: $($config.project_name)" -ForegroundColor Cyan