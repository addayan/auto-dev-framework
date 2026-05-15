# AI AutoDev Framework

通用 AI 自动化开发框架。

## 支持项目类型

- 游戏：Godot、Unity
- Web 应用：React、Vue、Next.js
- 移动 App：小程序、iOS、Android
- 桌面软件：Electron、Tauri
- 自动化工具：CI/CD、测试自动化
- 内容项目：文档站、Wiki

## 当前配置

- active_project: shengong
- 项目配置: projects\shengong\project.json

## 目录结构

```
framework/          通用框架规则
  rules/            安全规则、项目类型规则
  templates/       任务模板
  skills/           技能定义
  docs/             框架文档
projects/           项目 profiles
  shengong/         深宫惊鸿项目
    inbox/          待执行任务
    running/        正在执行
    done/           已完成
    failed/         失败
    logs/           运行日志
    next_tasks/     规划任务
    reviews/        复盘记录
    task_archive/   任务归档
    project_docs/   项目文档
scripts/            脚本目录
inbox/              旧版 inbox（兼容保留）
running/            旧版 running（兼容保留）
done/               旧版 done（兼容保留）
failed/             旧版 failed（兼容保留）
logs/               旧版 logs（兼容保留）
```

## 通用规则

- 通用规则：framework\rules
- 通用模板：framework\templates
- 通用技能：framework\skills

## 后续脚本

- worker.ps1：执行任务（v1.6 支持 -DryRun 空跑验证）
- planner.ps1：规划下一任务
- new-task.ps1：创建任务
- status.ps1：查看状态
- review-last.ps1：复盘
- start-worker.ps1：后台启动
- stop-worker.ps1：停止

## worker DryRun 空跑模式

worker.ps1 v1.6 新增 -DryRun 参数，用于正式执行前的安全验证。

**DryRun 行为：**
- 正常扫描 inbox 中的任务
- 打印将要执行的任务文件名和路径
- 打印将要调用的 opencode 命令摘要
- **不移动任务文件**（任务保留在 inbox）
- **不调用 opencode run**（不真正执行）
- lock 文件正常创建和释放

**推荐流程：**

先 DryRun 验证：
```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" -Project shengong -MaxTasks 1 -DryRun
```

确认无误后正式执行：
```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" -Project shengong -MaxTasks 1
```

DryRun 适用于所有任务级别，P0/P1/中改/大改任务必须先 DryRun 再正式执行。

## 模型配置

worker.ps1 v1.9 支持 -Model 和 -Variant 参数，默认使用：

- **执行模型：** `opencode/deepseek-v4-flash-free`
- **推理强度：** `high`

可通过命令行参数覆盖：

```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" ^
    -Project shengong -MaxTasks 1 -DryRun ^
    -Model "opencode/deepseek-v4-flash-free" -Variant "high"
```

若 `--variant high` 不被当前 OpenCode CLI 支持，worker 会自动降级为仅使用 `--model`，再降级为无参数调用。

## 版本

- 当前版本：1.7
- 旧版 inbox/running/done/failed/logs 暂时保留兼容