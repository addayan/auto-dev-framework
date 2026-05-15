# AutoDev Studio 变更日志

## v0.5.1（2026-05-15）

修复 worker 将历史日志中的 auto-rejecting / permission 误判为本次任务失败的问题

### 修改
- worker.ps1：权限失败检测改为精确匹配 OpenCode 原生工具失败行（! permission requested: / ✗ Read / ✗ Write / ✗ Edit / Error: The user rejected permission to use this specific tool call.）
- worker.ps1：逐行分析 stdout/stderr，只有 OpenCode 原生错误格式才判失败
- worker.ps1：检测到历史日志关键词但无真实工具失败时，仅记录日志不覆写 exitCode

### 规则
- 只读巡检类任务读取历史错误日志时不再误判失败
- 不启动 worker
- 不移动任务文件

---

## v0.5.0（2026-05-15）

新增稳定模式 — 让 auto 回到轻量、稳定、可控状态。

### 新增
- config.json：新增 `stable_mode` 配置块（enabled / default_max_tasks / allow_max_tasks_options / disable_start_loop_by_default / no_review_to_inbox / no_auto_cleanup_running_to_inbox / protect_core_scripts / all_new_tasks_to_pending）
- 启动1个.cmd：稳定模式执行 1 个任务
- 启动3个.cmd：稳定模式执行 3 个任务
- 启动5个.cmd：稳定模式执行 5 个任务
- 启动系统.cmd：显示稳定模式说明，提示使用 1/3/5 脚本
- docs/稳定模式说明.md：完整稳定模式文档
- DashboardPage：稳定模式已开启提示卡片，建议操作 1/3/5
- WorkerPage：稳定模式状态说明，推荐使用 cmd 小批量执行
- SettingsPage：稳定模式配置详情面板

### 修改
- worker.ps1：稳定模式下 MaxTasks 上限 5，running 残留检查，权限拒绝关键词检测
- start-loop.ps1：稳定模式下默认禁用，增加 -ForceLoop 参数，running/lock 检查
- cleanup-startup.ps1：稳定模式下只警告不移动文件
- status.ps1：增加稳定模式状态显示（开启/关闭、默认数量、允许数量、start-loop、REVIEW、running 残留、核心 scripts）
- .cmd 文件：使用无 BOM UTF-8 写入

### 规则
- start-loop 默认禁用
- REVIEW 不再进入 inbox，只进入 reviews
- running 残留不再自动回 inbox
- 核心 scripts 默认受保护
- 新任务先进 pending
- 不启动 worker
- 不修改 smart-scheduler/model-router/planner/common

---

## v0.4.13（2026-05-15）

修复 worker 调用 OpenCode 后未完整捕获 exitCode/stdout/stderr 的问题

### 修改
- worker.ps1：增加 `-NoReviewOnFailure` 参数
- worker.ps1：OpenCode 调用改用 `System.Diagnostics.Process` 直接启动 `opencode.cmd`（不再通过 `cmd.exe /c`）
- worker.ps1：使用 `BeginOutputReadLine`/`BeginErrorReadLine` 异步读取 stdout/stderr，避免大输出死锁
- worker.ps1：增加所有 CHECKPOINT 阶段（scan-inbox / move-to-running / read-task / save-prompt / opencode-run-start / opencode-run-exit / opencode-stdout / opencode-stderr / move-to-done / move-to-failed / release-lock）
- worker.ps1：opencode-run-exit 必须记录 exitCode、timedOut、durationSeconds
- worker.ps1：超时、异常、非零退出均保证任务移动到 failed，不残留 running
- worker.ps1：REVIEW 任务写入 `reviews/` 目录，不再直接进入 inbox
- worker.ps1：finally 始终释放 worker.lock，写 CHECKPOINT release-lock
- start-loop.ps1：增加连续失败保护，3 次失败后暂停循环
- start-loop.ps1：running 不为空时禁止启动新 worker
- start-loop.ps1：检测 stale worker.lock 并输出警告
- start-loop.ps1：failed 数量增加时输出警告
- smart-scheduler.ps1：默认 max_release_per_round 降至 5
- smart-scheduler.ps1：failed > 0 时每轮最多 release 3 个
- smart-scheduler.ps1：failed >= 10 时只允许 readonly/doc，禁止 modify
- cleanup-startup.ps1：running 残留不再移回 inbox，改为移到 failed 并加 `STALE_RUNNING_` 前缀
- cleanup-startup.ps1：增加日志记录到 `logs/cleanup_startup.log`

### 规则
- opencode/current 不传 `--model`
- 不把 prompt 文件内容拼到命令行
- 不修改任务队列旧文件
- 不启动 worker

---

## v0.4.12（2026-05-15）

修复 OpenCode `-f` 参数格式——`-f` 是附加文件，必须搭配 prompt 文本

### 修改
- worker.ps1：`$taskMessage` 改为中文指令，格式改为 `"指令" -f 文件`
- worker.ps1：策略 A/B/C args 统一调整为 `$taskMessage` 在前、`-f $promptFile` 在后
- worker.ps1：日志命令仅显示安全摘要 `opencode run "<instruction>" -f "<promptFile>"`
- worker.ps1：DRY RUN 显示格式同步更新
- worker.ps1：新增失败日志，检测到 "File not found: Execute" 时提示 "OpenCode 参数格式错误！请检查 -f 附加文件调用方式"
- planner.ps1：两条 `opencode run` 调用改为 `"指令" -f 文件` 顺序
- worker.ps1：新增验证注释 "OpenCode -f 用作附加文件，后面必须提供 prompt 文本。"

### 规则
- `opencode run "指令" -f 文件路径` 是正确格式
- opencode/current 不传 `--model`
- 不把 prompt 文件内容拼到命令行
- 不修改任务队列
- 不启动 worker

---

## v0.4.11（2026-05-15）

修复 worker OpenCode 调用参数顺序

### 修改
- worker.ps1：修复 opencode run 参数顺序，`-f` 放在消息文本之前
- worker.ps1：日志不再将完整消息文本拼入命令，只显示 `opencode run -f "promptFile"`
- worker.ps1：改用 System.Diagnostics.Process 替代 Start-Job + Start-Process，超时可 Kill 进程
- worker.ps1：超时时输出中文日志 "OpenCode 执行超时"，自动 Kill 进程并标记失败

---

## v0.4.10（2026-05-15）

清理旧模型硬编码回退

### 修改
- worker.ps1：删除 `deepseek/deepseek-v4-flash` 硬编码回退，所有兜底统一为 `opencode/current`
- 所有 fallback 路径均改为设置 `$useOpenCodeCurrent = $true`，不再传 `--model`
- auto 完全跟随 OpenCode 当前默认模型，不再维护任何独立模型名

---

## v0.4.9（2026-05-15）

auto 模型调用统一跟随 OpenCode

### 新增
- config.json：新增 `use_opencode_current_model: true`，所有模型字段改为 `opencode/current`
- model-router.ps1：识别 `opencode/current`/`current`/`auto`/空值，输出中文提示并返回标记
- worker.ps1：检测到 `opencode/current` 时不传 `--model`，由 OpenCode 使用自身默认模型
- planner.ps1：检测到 `opencode/current` 时不传 `--model`，由 OpenCode 使用自身默认模型
- workerReader.cjs：返回 `rawModel`/`useOpenCodeCurrentModel` 字段，前端可区分

### 修改
- DashboardPage：Worker 状态卡片显示"OpenCode 当前默认模型"
- WorkerPage：模型字段显示"OpenCode 当前默认模型"（绿色标记）
- SettingsPage：模型配置区改为说明：模型由 OpenCode 配置决定
- 清理所有旧模型名（opencode/deepseek-v4-flash-free、ollama/qwen2.5-coder:7b、deepseek/deepseek-v4-flash 等）

### 规则
- auto 不再维护独立模型名，避免模型不一致
- 配置使用占位 `opencode/current`
- opencode/current 不传入 `--model` 参数
- 不修改 OpenCode 自身的 opencode.json
- 不启动 worker

---

## v0.4.8（2026-05-14）

任务详情编辑功能

### 新增
- TaskDetailPage：编辑模式，Markdown 内容可编辑 textarea
- 保存逻辑：pending 任务直接覆写原文件，非 pending 任务保存到 pending
- PUT /api/tasks/save：后端保存接口，安全校验（仅限 pending 目录）
- 编辑/取消切换按钮，保存成功/失败提示

### 修改
- TaskDetailPage 重构：提取 _statusColor、btnStyle、smBtn 公共样式

---

## v0.4.7（2026-05-14）

设置页增强

### 新增
- SettingsPage：路径项增加「复制路径」按钮 + 复制成功提示
- Worker 脚本检测：检查 worker.ps1/start-worker.ps1/stop-worker.ps1 是否存在，显示 ✅/❌
- 项目健康检查：检查 7 个队列目录是否存在，Grid 两列显示
- 模型配置区：显示 5 个模型的配置信息
- 协作目录 + 版本说明区域保留

### 修改
- SettingsPage 完全重写，从静态文本改为交互式

---

## v0.4.6（2026-05-14）

Worker 页面自动刷新

### 新增
- WorkerPage：每 10 秒自动轮询 /api/worker/status
- 页面不可见时暂停轮询（document.visibilitychange）
- 状态变化提示：worker 运行/空闲切换时显示通知（3 秒自动消失）
- 自动刷新开关按钮（🟢 开 / ⚪ 关）
- 上次更新时间：显示「刚刚 / N 秒前 / N 分钟前」

### 修改
- WorkerPage 重构：useCallback 优化轮询逻辑
- 用 silentRefresh 分离首次加载和静默刷新

---

## v0.4.5（2026-05-14）

批量确认到 inbox

### 新增
- POST /api/pending/batch-confirm：批量确认多个 pending 任务到 inbox
- PendingPage：新增复选框勾选 +「批量确认到队列」按钮 + 结果展示
- 每个任务仍经过 confirmPending 的安全检查，不通过的单独显示错误

### 修改
- PendingPage：任务卡片左侧增加 checkbox，顶部增加批量操作栏

### 安全
- 批量确认仍经过安全检查
- 不通过的任务不会写入 inbox

---

## v0.4.4（2026-05-14）

批次任务标签显示 + 协作报告入口

### 新增
- PendingPage：按文件名和 Markdown 内容显示任务类型标签（批次任务/阶段检查/最终总结/普通任务）
- TasksPage：同样显示任务类型标签
- Dashboard：待确认面板显示批次/检查/总结任务数量统计
- CollabReportsPage：只读读取 C:/rpg/auto/123 和 C:/rpg/auto_collab 中的报告/任务建议/复盘文件
- GET /api/collab/reports：只读 API
- 导航新增「协作报告」
- SettingsPage：显示协作目录路径和版本说明

### 标签规则
- 文件名 BATCHTASK_ 开头 → 紫色「批次任务」
- Markdown 含「阶段检查任务」→ 蓝色「阶段检查」
- Markdown 含「最终总结任务」→ 绿色「最终总结」
- 其他 → 灰色「普通任务」

### 安全
- 不写入 inbox
- 不启动 worker

---

## v0.4.3（2026-05-14）

批次计划拆分为待确认任务

### 新增
- POST /api/batch-plan/split-preview：生成拆分预览
- POST /api/batch-plan/split-save：批量保存拆分任务到 pending
- server/batchSplitter.cjs：拆分逻辑，根据风险类型生成级别/角色
- BatchPlanPage「批次计划拆分」功能区：预览拆分结果 + 保存到待确认
- 每个拆分任务包含完整字段：标题/类型/级别/角色/允许修改/禁止修改/安全规则/验收标准

### 任务类型
- 普通任务：根据风险类型自动判断级别（只读/小改/中改）和主角色
- 阶段检查任务：只读，主角色测试验收，协作安全审查
- 最终总结任务：只读，主角色项目经理，协作测试验收+安全审查

### 风险类型映射
- 只读/文档 → 只读 + 项目经理
- UI/前端 → 小改 + 前端工程师
- API/写入 → 中改 + 全栈工程师
- worker/队列 → 中改 + 系统工程师
- 危险操作 → 只读调研 + 安全审查

### 安全
- 拆分结果保存到 pending，不写入 inbox
- 不启动 worker
- 不修改任何文件

---

## v0.4.2（2026-05-14）

批次计划与效率策略

### 新增
- BatchPlanPage：批次名称/目标/多任务输入、效率策略选择、生成预览、保存到 pending
- 4 种效率策略：极速（每 5 插 1）、标准（每 3 插 1）、稳健（每 2 插 1）、严格（每 1 插 1）
- 5 种风险类型：只读/文档、UI/前端、API/写入、worker/队列、危险操作
- 风险类型自动推荐策略，危险操作红色警告
- 自动插入阶段检查任务和最终总结任务
- 保存到 pending（复用 /api/pending/import）
- 导航新增「批次计划」/batch-plan
- Dashboard 快捷入口「新建批次计划」

### 安全规则
- 不允许删除文件、移动文件、修改 scripts/worker.ps1、写入 API Key
- 大改/危险任务必须先生成只读调研任务
- 检查任务和总结任务必须是只读
- 批次失败时应暂停后续任务
- 所有任务进入 inbox 前仍需经过 pending 安全审查

### 说明
- 批次计划保存到 pending，不直接执行
- 本版本不启动/停止 worker

---

## v0.4.1（2026-05-14）

worker 启动前检查 / 执行前体检

### 新增
- server/preflightReader.cjs：8 项检查规则（lock/running/inbox/pending/failed/log/model/dirs）
- GET /api/worker/preflight：返回检查项列表、阻断问题、警告、建议、风险等级
- WorkerPage「启动前检查」面板：显示检查项明细、阻断/警告/建议，运行按钮
- DashboardPage：首页显示启动前检查摘要（可以启动/禁止启动）
- SettingsPage：版本说明（v0.4.1 支持启动前检查，暂不支持启动/停止）

### 检查规则（8 项）
1. worker.lock 检查：不存在→通过，存在且有任务→警告，存在但没任务→失败
2. running 检查：空→通过，有任务→失败（禁止启动）
3. inbox 检查：0→警告，1-5→通过，6-10→通过+建议，>10→警告
4. pending 检查：0→通过，>0→警告，>5→阻断
5. failed 检查：0→通过，1-5→警告，>5→失败（阻断）
6. 最新日志检查：含错误关键词→警告
7. 模型配置检查：能读取→通过
8. 队列目录检查：全部存在→通过，缺失→失败（阻断）

### 风险等级
- 低：无阻断，少量警告
- 中：有警告项
- 高：pending>5 / inbox>10 / failed>3 / 日志含错误
- 禁止：有阻断问题

### 安全
- 启动/停止按钮仍禁用
- 不启动 worker，不修改任何文件

---

## v0.4.0（2026-05-14）

worker 状态读取与运行健康检查

### 新增
- server/workerReader.cjs：只读读取 worker.lock、队列数量、最新日志、模型配置
- GET /api/worker/status：返回 worker 运行状态、健康判断、风险提示
- WorkerPage：worker 状态总览、风险提示、最新日志预览、启动/停止按钮（禁用）
- 左侧导航新增 Worker 入口
- DashboardPage：首页显示 Worker 状态卡片（健康色标）
- LogsPage：对含 ERROR/failed/Exception 等关键词的日志标记 [可能异常]
- SettingsPage：新增 worker 脚本路径和版本说明

### 健康判断规则
- 正常：lock 正常或运行中
- 注意：有失败任务 或 inbox > 10 或日志含错误关键词
- 异常：lock 与 running 状态不一致

### 安全
- 启动/停止按钮均禁用，提示「当前版本只读监控」
- 不启动 worker，不修改任何文件

---

## v0.3.3（2026-05-14）

任务搜索、筛选与首页体验优化

### 新增
- TasksPage：搜索框（搜索标题/文件名/摘要/内容）、状态筛选、级别筛选、优先级筛选、排序（最近更新/最早更新/状态优先/失败优先）
- DashboardPage：「今日重点」区域（按失败→待确认→执行中→平稳判断）、快捷卡片、最近待确认/执行中任务列表
- PendingPage：搜索框 + 筛选（全部/通过/有警告/不通过/大改/危险）
- LogsPage：搜索框（搜索文件名/内容预览）
- TaskCard：新增文件名显示、状态子提示（等待你审核/等待 worker/正在处理/已完成/需要复盘）、状态彩色左边框

### 修改
- TasksPage 任务卡片用 useMemo 优化筛选性能
- DashboardPage 重构为今日重点 + 快捷入口 + 分类列表
- CHANGELOG.md：新增 v0.3.3

### 安全
- 仍为只读，不修改任何文件

---

## v0.3.2（2026-05-14）

任务详情与日志关联优化

### 新增
- TaskDetailPage：根据任务状态显示不同按钮（待确认→去待确认页，执行中→查看进度，失败→生成复盘+查看日志）
- 失败任务复盘 Markdown 预览生成（含原任务信息、失败原因、日志引用、修复建议、安全要求）
- 复盘预览支持「复制复盘 Markdown」到剪贴板 +「保存到待确认」调用 /api/pending/import
- 任务详情底部显示「相关日志」（最近 3 个日志，可点击查看）
- DashboardPage：最近失败任务列表、最近日志列表、快捷入口按钮
- TasksPage：按状态左侧彩色边框（失败红、执行中黄、待确认橙）

### 修改
- LogsPage：显示最近 20 个日志，新增预览内容截取
- TasksPage：待执行/执行中/失败卡片增加状态提示文字
- DashboardPage：新增快捷入口、失败任务面板、最近日志面板
- CHANGELOG.md：新增 v0.3.2

### 安全
- 复盘只保存到 pending，不直接进入 inbox
- 不删除或移动任何任务文件

---

## v0.3.1（2026-05-14）

待确认任务详情 + 安全审查面板优化

### 新增
- PendingPage：点击任务卡片展开详情区（标题、文件名、更新时间、完整 Markdown、安全检查结果）
- 安全审查面板（ValidationPanel）：显示总体结果、任务级别、错误列表（红）、警告列表（黄）、建议列表（蓝）、安全项检查清单（8 项）
- 确认进入队列前前端再次校验：valid=false 时禁止确认，大改/危险任务 window.confirm 二次确认
- confirmPending 后端再次校验：读取文件后重新 validateTask，不通过则拒绝写入 inbox
- GET /api/pending 返回每个任务的 validation 字段

### 修改
- server/taskWriter.cjs：confirmPending 新增 validateTask 检查，validateTask 返回 checks 数组（8 项安全明细）
- server/taskReader.cjs：getTasksByDir 对 pending 目录自动附加 validation
- src/api.ts：ValidationResult 新增 checks 字段
- TasksPage：待确认任务卡片下方显示「去确认」按钮，跳转到 /pending
- 文案优化：待确认不是待执行，确认后才进入 inbox

### 安全
- 确认进入 inbox 前前后端双校验
- 大改/危险任务二次确认
- 不删除 pending 原文件

---

## v0.3.0（2026-05-14）

导入 GPT 任务 + 待确认机制

### 新增
- pending 目录（C:/rpg/auto/projects/shengong/pending）
- 后端：POST /api/pending/import、POST /api/pending/confirm、GET /api/pending、POST /api/task/validate
- 前端：PendingPage（导入 GPT → 安全检查 → 保存待确认 → 确认进入 inbox）
- 任务安全检查规则（project.godot、禁止删除/移动文件、写入 API Key 等）

### 修改
- TasksPage：新增「待确认」「候选任务」筛选
- DashboardPage：统计新增「待确认」「候选任务」
- SettingsPage：新增 pending/next_tasks/inbox 目录显示
- 导航：「草稿」→「候选任务」，新增「待确认」
- next_tasks 显示名改为「候选任务」

### 只读说明
- 仅 pending 和 inbox 可写入，其他目录仍然只读
- 不会启动 worker
- 不会修改 worker.ps1

---

## v0.2.1（2026-05-14）

启动体验与路由导航完善

### 新增
- concurrently 一键启动（npm run dev:all）
- react-router-dom 路由（9 条路由）
- TaskDetailPage（路由 /tasks/:taskKey）
- LogDetailPage（路由 /logs/:logKey）

### 修改
- App.tsx：BrowserRouter + Routes
- MainLayout：useLocation + useNavigate 导航高亮
- TasksPage：点击任务卡片跳转详情页
- LogsPage：点击日志跳转详情页
- README：路由列表和一键启动说明

---

## v0.2.0（2026-05-14）

接入真实 AUTO 任务数据（只读模式）

### 新增
- server/index.cjs（Express API 服务，端口 3721）
- server/taskReader.cjs（从 inbox/running/done/failed/next_tasks 读取 .md）
- server/logReader.cjs（从 logs 读取 .log）
- src/api.ts（前端 API 调用层）
- 5 个只读 API：/api/status、/api/tasks、/api/tasks/data、/api/logs、/api/logs/data

### 修改
- DashboardPage：从 API 读取真实统计和最近任务
- TasksPage：从 API 读取真实任务列表，点击展开详情
- DraftsPage：从 API 过滤草稿
- LogsPage：从 API 读取真实日志
- SettingsPage：从 API 显示真实路径
- package.json：新增 npm run server 脚本

### 安全
- 所有 API 只读
- 路径限制在 C:/rpg/auto/projects/shengong 内

---

## v0.1.0（2026-05-14）

AutoDev Studio 静态 UI 骨架

### 新增
- React + Vite + TypeScript 项目脚手架
- MainLayout（左侧导航 + 顶部栏）
- 8 个页面：Dashboard、Projects、Tasks、TaskDetail、Drafts、Logs、UiEditor、Settings
- 共享组件：StatusBadge、StatCard、TaskCard
- UI 布局合同（src/design/ui-layout-contract.md）
- UI 编辑器配置示例（src/design/ui-editor-schema.json）

- 记录 Windows PowerShell 5.1 生成 .cmd/.bat 时的 UTF-8 BOM 问题；后续启动脚本统一使用无 BOM UTF-8 写入。
