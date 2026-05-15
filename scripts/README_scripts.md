# Scripts - AI AutoDev Framework

## New Version (Project Profile Supported)

All new scripts support `-Project` parameter, default project is `shengong`.

### Commands

#### Start Worker
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\worker.ps1 -Project shengong
```

Or in background:
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\start-worker.ps1 -Project shengong
```

#### Stop Worker
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\stop-worker.ps1 -Project shengong
```

#### View Status
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\status.ps1 -Project shengong
```

#### Create Task
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\new-task.ps1 -Project shengong -Name P001_task.md
```

Or from clipboard:
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\new-task.ps1 -Project shengong
```

#### Run Planner
```powershell
powershell -ExecutionPolicy Bypass -File C:\auto\scripts\planner.ps1 -Project shengong
```

## Project Structure

Each project has its own directories under `C:\auto\projects\{project_id}\`:
- inbox/
- running/
- done/
- failed/
- logs/
- next_tasks/
- reviews/

## Compatibility

Old scripts at `C:\auto\` root remain available:
- worker.ps1 (old version)
- planner.ps1 (old version)
- new-task.ps1 (old version)
- status.ps1 (old version)

New scripts are located at `C:\auto\scripts\`.

## Scripts List

| Script | Function | Project Support |
|--------|----------|-----------------|
| common.ps1 | Common functions | Yes (internal) |
| worker.ps1 | Execute tasks | Yes |
| planner.ps1 | Plan next task | Yes |
| new-task.ps1 | Create task | Yes |
| status.ps1 | Show status | Yes |
| start-worker.ps1 | Start in background | Yes |
| stop-worker.ps1 | Stop worker | Yes |