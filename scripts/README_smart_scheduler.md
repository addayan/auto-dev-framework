# Smart Scheduler - 智能任务调度系统

## 系统说明

智能任务调度与模型降级系统，用于控制任务执行量、任务风险、模型使用、失败熔断和限流降级。

### 目录说明

| 目录 | 说明 |
|------|------|
| task_pool | 任务池，可放无限多任务 |
| inbox | 执行队列，只放本轮允许执行的任务 |
| running | 正在执行的任务 |
| done | 已完成任务 |
| failed | 失败任务 |
| blocked | 高风险或不允许自动执行的任务 |
| paused | 熔断后暂停的任务 |

### 模型路由

| 任务类型 | 使用模型 |
|----------|----------|
| 只读检查/测试/验收 | opencode/ring-2.6-1t-free |
| 文档记录 | opencode/minimax-m2.5-free |
| 开发/修复/优化 | opencode/minimax-m2.5-free |
| 规划 | openai/gpt-5.4-fast |
| 深度规划 | openai/gpt-5.5 |

### GPT 限流自动切换

当检测到限流时，系统自动：
1. 标记 planner_rate_limited = true
2. 切换到 fallback 模型：opencode/minimax-m2.5-free
3. 记录到 task_process.md

### 失败熔断

- failed=1：暂停高风险任务
- failed=2：暂停所有 modify 任务
- failed=3：只允许 review/fix/acceptance

### 每轮限制

- max_release_per_round: 20
- max_modify_per_round: 8
- max_readonly_per_round: 8
- max_doc_per_round: 5
- max_big_change_per_round: 0

### 里程碑

- 每20个任务建议小验收 (milestone_report.md)
- 每50个任务建议大验收
- 每日生成 daily_report.md

---

## 常用命令

### 查看状态
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\status.ps1 -Project shengong
```

### 分析任务
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\task-analyzer.ps1 -Project shengong -TaskFile "任务文件名"
```

### 释放一批任务
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\smart-scheduler.ps1 -Project shengong
```

### 检查变更范围
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\change-checker.ps1 -Project shengong
```

### 生成阶段报告
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\milestone-report.ps1 -Project shengong
```

### 生成每日报告
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\daily-report.ps1 -Project shengong
```

### 更新面板总览
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\update-dashboard.ps1 -Project shengong
```

### 启动 worker
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\worker.ps1 -Project shengong
```

### 查看任务进程
```powershell
notepad D:\auto\projects\shengong\task_process.md
```

### 查看 checkpoint
```powershell
notepad D:\auto\projects\shengong\checkpoint.md
```

### 运行 planner
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\planner.ps1 -Project shengong
```

### 停止 worker
```powershell
powershell -ExecutionPolicy Bypass -File D:\auto\scripts\stop-worker.ps1 -Project shengong
```

---

## 报告文件

- task_process.md - 任务进程总览
- checkpoint.md - 每次释放任务的检查点
- change_check_report.md - 变更范围检查报告
- milestone_report.md - 阶段里程碑报告
- daily_report.md - 每日进度报告
- dashboard.md - 面板总览

---

## 文件说明

- config.json - 框架配置，包含 smart_scheduler 和 model_router 设置
- model-router.ps1 - 模型路由，根据任务类型选择模型
- smart-scheduler.ps1 - 任务调度，控制任务释放和熔断
- task-analyzer.ps1 - 任务分析，输出优先级/风险/分数
- change-checker.ps1 - 变更检查，检查越界修改
- milestone-report.ps1 - 里程碑报告
- daily-report.ps1 - 每日报告
- worker.ps1 - 任务执行器，集成模型路由和状态更新
- planner.ps1 - 任务规划器，使用模型路由选择规划模型
- update-dashboard.ps1 - 仪表板更新，更新 dashboard.md

---

版本：1.0
更新日期：2026-05-12