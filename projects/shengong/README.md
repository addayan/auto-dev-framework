# 深宫惊鸿 AutoDev 使用指南

> 本文档是《深宫惊鸿》项目的 AI 自动开发使用手册。
> 它使用 `C:/rpg/auto` 作为自动系统本体。
> Godot 项目路径是 `C:/rpg/深宫惊鸿系统框架`。
> Godot 插件只是适配入口，真正的任务、队列、worker、日志都在 auto 本体中。

---

## 1. 项目说明

《深宫惊鸿》是一个用 Godot 引擎开发的游戏项目。为了更高效地推进开发，我们引入了 AI 自动化协作系统。

### 核心架构

整个系统由三部分组成：

| 组成部分 | 作用 | 路径 |
|---------|------|------|
| auto 本体 | 任务队列、脚本、日志存放位置 | `C:/rpg/auto` |
| Godot 游戏项目 | 实际开发目标 | `C:/rpg/深宫惊鸿系统框架` |
| Godot 插件 | 适配入口，方便在 Godot 中操作 auto | 插件启用后出现在右侧 Dock |

**重要：auto 本体是系统核心，Godot 插件只是入口。**

---

## 2. 最简单工作流

只需 8 步：

```
第1步：在网页 AI（ChatGPT / Claude / DeepSeek）里生成任务 Markdown
第2步：复制任务内容
第3步：保存到 C:/rpg/auto/projects/shengong/inbox
第4步：worker 读取任务
第5步：OpenCode 执行
第6步：成功进入 done
第7步：失败进入 failed
第8步：日志进入 logs
```

---

## 3. 核心目录说明

```
C:/rpg/auto/projects/shengong/
├── inbox/              # ★ 任务入口，放任务工单的地方
├── running/            # 正在执行的任务
├── done/               # 已完成的任务
├── failed/             # 失败的任务
├── logs/               # 执行日志
├── reviews/            # 失败复盘记录
├── next_tasks/         # 规划中的候选任务
├── task_archive/      # 归档的旧任务
├── project_docs/       # 项目文档
└── project.json        # 项目配置文件
```

### inbox（最重要）

**inbox 是任务入口。** 所有要执行的任务都放这里。

路径：`C:/rpg/auto/projects/shengong/inbox`

格式：每个任务是一个 `.md` 文件（Markdown 格式）

### running

worker 正在执行的任务。执行完成后，工单会从 running 移到 done 或 failed。

### done

执行成功的任务。可以回头查看已完成的工作。

### failed

执行失败的任务。**不要直接重试**，要先看日志分析原因。

### logs

worker 执行过程的详细记录。出问题后先看这里，不要盲目重试。

### reviews

失败复盘记录。每次失败都要生成复盘文档，避免重复犯错。

### next_tasks

规划中的候选任务。可以提前写好任务文档放这里。

### task_archive

归档的旧任务。不再需要的任务可以归档。

---

## 4. 深宫项目角色

只保留五类角色：

| 角色 | 职责 |
|------|------|
| 项目经理 | 统筹规划、任务分配、进度跟踪、复盘总结 |
| 游戏工程师 | 游戏脚本、场景搭建、插件开发、引擎相关 |
| 剧情主笔 | 故事设计、台词撰写、剧情节点、情感描写 |
| 测试验收 | 功能测试、回归测试、验收检查、问题记录 |
| 安全审查 | 安全检查、权限审查、路径验证、风险评估 |

---

## 5. 主角色 + 协作角色

**一个任务只有一个主角色，可以有多个协作角色。**

这意味着：不是「多个 worker 同时跑」，而是「让一个任务从多个角度被检查和执行」。

### 举例

| 任务 | 主角色 | 协作角色 | 说明 |
|------|--------|---------|------|
| 插件开发 | 游戏工程师 | 安全审查、测试验收 | 先开发，再检查安全，最后测试 |
| 剧情润色 | 剧情主笔 | 测试验收 | 先润色，再验收格式 |
| 夜间巡检 | 项目经理 | 安全审查、测试验收 | 先规划，再检查安全，最后测试 |
| Bug修复 | 游戏工程师 | 测试验收 | 先修复，再测试验证 |

---

## 6. 标准任务模板

每个放进 inbox 的任务必须是这个格式：

```markdown
# 任务标题

> 任务ID: xxx | 标记: xxx | 类型: xxx | 级别: xxx | 优先级: xxx

---

## 1. 基本信息

| 项目 | 内容 |
|------|------|
| 任务ID | xxx |
| 任务标题 | xxx |
| 任务类型 | xxx |
| 任务级别 | 只读/小改/中改/大改/危险 |
| 优先级 | 高/中/低 |
| 项目根目录 | C:/rpg/深宫惊鸿系统框架 |

---

## 2. 任务目标

（详细描述任务要做什么）

---

## 3. 主角色

（游戏工程师 / 剧情主笔 / 项目经理 / 测试验收 / 安全审查）

---

## 4. 协作角色

（可选，多个用逗号分隔）

---

## 5. 允许修改

（每行一个路径，支持通配符）

示例：
- res://scenes/**/*.tscn
- res://scripts/**/*.gd
- res://themes/*.tres

---

## 6. 禁止修改

（每行一个路径，绝对不能改的地方）

必须包含：
- project.godot
- scripts/autoload/存档管理器.gd
- scripts/autoload/全局状态.gd
- scripts/autoload/游戏状态.gd
- scripts/autoload/剧情管理器.gd
- scenes/**/*.tscn
- 删除文件
- 移动文件
- 写入 API Key

---

## 7. 执行步骤

（一步一步写清楚怎么做）

示例：
1. 检查场景文件中是否有错误引用
2. 打开对应脚本
3. 修复拼写错误
4. 保存文件
5. 运行测试验证

---

## 8. 验收标准

（怎么判断任务完成了）

示例：
- [ ] 检查代码规范
- [ ] 运行游戏测试
- [ ] 输出变更报告

---

## 9. 安全规则

（必须遵守的规则）

必须包含：
- 不允许删除文件
- 不允许大范围重命名
- 不允许修改 C:/rpg/auto
- 大改系统必须先生成只读调研任务
- 修改后必须输出变更报告
- 有效修改必须记录开发文档

---

## 10. 输出要求

（任务完成后要输出什么）

示例：
- 变更报告（改了哪些文件）
- 验证结果（功能是否正常）
- 更新开发文档
```

### 6.1 任务依赖（可选）

如果需要指定任务执行顺序，可以在任务文档中添加 `## Depends On` 字段：

```markdown
## Depends On
- P101
- P202
```

依赖的任务 ID 必须与任务文件名开头的 ID 一致（如 `P101_xxx.md`）。
依赖未完成时，调度器会自动跳过当前任务，等待依赖任务完成后才会释放。

---

## 7. 我该怎么问 AI

### 万能 Prompt

把下面这段话复制到 ChatGPT / Claude / DeepSeek 里使用：

```
你是一个专业的 AI 自动化任务规划助手。

请根据我的需求，生成一个标准的《深宫惊鸿》项目任务 Markdown 文档。

## 我的需求是：
（在这里写你的需求，比如：修复插件报错、新增一个UI界面、整理剧情节点等）

## 请生成包含以下内容：
1. 任务标题
2. 任务类型（只读检测、小改Bug、大改系统、文档记录、剧情节点、测试验收等）
3. 任务级别（只读、小改、中改、大改、危险）
4. 主角色（项目经理、游戏工程师、剧情主笔、测试验收、安全审查）
5. 协作角色（可以从上面选，最多选3个）
6. 任务目标（详细描述要做什么）
7. 允许修改（每行一个路径）
8. 禁止修改（必须包含 project.godot 和核心系统文件）
9. 执行步骤（一步一步写）
10. 验收标准（怎么判断完成了）
11. 安全规则（必须遵守的规则）
12. 输出要求（完成后输出什么）

## 项目信息：
- 项目根目录：C:/rpg/深宫惊鸿系统框架
- 这是一个 Godot 游戏项目
- 使用 GDScript 语言

## 重要提示：
- 不要让 AI 自由发挥超出需求范围
- 禁止修改 project.godot
- 禁止删除文件、移动文件
- 禁止写入 API Key
- 大改和危险任务必须人工确认
```

---

## 8. 常用任务示例

### 示例 1：Godot 插件修复任务

```
帮我生成一个任务：修复《深宫AI协作台》插件的 Parse error。
错误信息是："Failed to load script ai_workbench_dock.gd with error Parse error"

任务要求：
- 检查 ai_workbench_dock.gd 文件
- 找出语法错误（可能是冒号缺失、缩进错误、中文标点混用）
- 修复错误
- 不修改其他文件
- 不修改 tscn 场景文件

主角色：游戏工程师
协作角色：安全审查
```

### 示例 2：剧情润色任务

```
帮我生成一个任务：润色第一章「初入宫门」的剧情对话。

任务要求：
- 优化人物对话的流畅度
- 检查台词是否符合角色设定
- 补充情感描写
- 不修改剧情节点结构

主角色：剧情主笔
协作角色：测试验收
```

### 示例 3：失败复盘任务

```
帮我生成一个失败复盘任务。

背景：
- 上一个任务：修复 UI 布局错误
- 执行失败，文件移到了 failed 目录
- 错误日志显示：找不到节点路径

任务要求：
- 读取失败任务的日志
- 分析失败原因
- 生成改进建议
- 整理教训总结

主角色：项目经理
协作角色：游戏工程师、测试验收
```

### 示例 4：安全检查任务

```
帮我生成一个安全检查任务。

任务要求：
- 检查 inbox 中的任务文档
- 验证「禁止修改」路径是否完整
- 检查是否有越权修改
- 生成安全审查报告

主角色：安全审查
协作角色：项目经理
```

### 示例 5：夜间巡检任务

```
帮我生成一个夜间自动巡检任务。

任务要求：
- 检查项目文件完整性
- 扫描潜在错误
- 检查资源引用
- 生成巡检报告
- 不能修改任何文件

主角色：项目经理
协作角色：安全审查、测试验收

注意：
- 只读检查，不修改任何文件
- 夜间可以执行
- 生成报告放在 project_docs/
```

---

## 9. 安全红线

**绝对禁止的事项：**

| 禁止项 | 原因 |
|--------|------|
| 禁止修改 project.godot | 会破坏整个项目配置 |
| 禁止删除文件 | 不可逆，会丢失代码 |
| 禁止移动文件 | 会破坏引用关系 |
| 禁止写入 API Key | 会被提交到代码仓库 |
| 禁止夜间执行危险任务 | 没人监督，容易出问题 |
| 禁止多个 worker 同时运行 | 会产生冲突 |
| 禁止 failed 无限重试 | 会浪费资源，可能越改越错 |
| 禁止全项目扫描 assets | 会产生大量日志 |
| 禁止不看日志就反复运行 | 浪费时间和资源 |
| 禁止让 AI 自由发挥「大改整个项目」 | 超出需求范围 |

---

## 10. 出错怎么办

### 普通人步骤

1. **看 failed** - 去 `C:/rpg/auto/projects/shengong/failed` 找到失败的任务
2. **看 logs** - 去 `C:/rpg/auto/projects/shengong/logs` 找到对应的日志文件
3. **不要重复跑失败任务** - 失败一定有原因，盲目重试只会浪费资源
4. **生成复盘任务** - 用万能 Prompt 让 AI 生成复盘文档
5. **小修后再执行** - 每次只改一个地方，不要一次改太多

### 复盘文档格式

```markdown
# 失败复盘：[原任务文件名]

## 失败原因
（分析日志，写出原因）

## 教训总结
（这次学到了什么）

## 改进建议
（下次怎么做）
```

---

## 11. 后续与 Godot 插件的关系

### Godot 插件的定位

Godot 插件只是方便在 Godot 中操作 auto 的适配器。

**它只做：**
- 打开 auto 控制台
- 显示 auto 状态摘要（inbox 数量、running 数量、failed 数量）
- 从 Godot 生成任务，把任务交给 auto
- 不承担完整控制台功能

**真正重要的是：**
- 任务在 `C:/rpg/auto/projects/shengong/inbox`
- 队列在 `C:/rpg/auto/projects/shengong/running`
- Worker 执行在 `C:/rpg/auto/scripts/worker.ps1`
- 日志在 `C:/rpg/auto/projects/shengong/logs`

### 后续发展

auto 未来要有自己的独立 Web 控制台（http://127.0.0.1:8765），可以适配 Godot、App、小程序、Web 等所有开发环境。Godot 插件只是其中一种适配方式。

---

## 12. 任务导入与校验脚本

### 12.1 这两个脚本是做什么的

| 脚本 | 用途 |
|------|------|
| validate-task.ps1 | 校验任务文件是否合格（只读检查，不修改文件） |
| import-task.ps1 | 把合格的任务导入项目的 inbox |

### 12.2 如何校验任务

使用 validate-task.ps1 校验任务 Markdown 文件：

```powershell
powershell -ExecutionPolicy Bypass -File C:/rpg/auto/scripts/validate-task.ps1 -TaskFile "C:/Users/adday/Desktop/task.md"
```

校验内容：
- 文件是否存在
- 是否是 .md 格式
- 是否包含所有必填字段
- 是否有危险内容（允许修改 project.godot、删除文件等）

校验输出：
- 合格：显示「任务文件检查通过」
- 不合格：显示缺失字段和风险项

### 12.3 如何导入任务

使用 import-task.ps1 导入任务到项目 inbox：

```powershell
powershell -ExecutionPolicy Bypass -File C:/rpg/auto/scripts/import-task.ps1 -Project shengong -Source "C:/Users/adday/Desktop/task.md"
```

参数说明：
- `-Project`：项目名称，默认 shengong
- `-Source`：源任务文件路径

导入流程：
1. 先用 validate-task.ps1 校验任务
2. 校验通过后，复制到 `C:/rpg/auto/projects/shengong/inbox`
3. 自动生成规范文件名：`优先级_日期时间_角色代号_任务标题.md`
4. 输出导入成功和目标路径

### 12.4 导入失败怎么办

如果导入失败，可能是以下原因：

1. **校验失败** - 任务文件缺少必填字段或有危险内容
   - 解决方法：修复任务文件后重新校验

2. **源文件不存在** - 路径错误或文件已删除
   -解决方法：检查文件路径是否正确

3. **inbox 目录不存在** - 项目配置问题
   - 解决方法：检查项目配置是否正确

### 12.5 为什么导入前要先校验

校验是为了确保：
- 任务文件格式正确，有完整的必填字段
- 没有危险操作（如允许修改 project.godot）
- 不会把不合格的任务导入 inbox
- worker 执行时不会因为格式问题出错

**重要：不要把不合格的任务导入 inbox。**

---

## 13. 任务导入与安全校验

### 13.1 安全校验的重要性

**不要直接把危险任务放入 inbox。**

危险任务（如删除文件、移动文件、修改 project.godot）一旦进入 inbox，worker 可能会执行，导致：
- 项目配置被破坏
- 代码被删除无法恢复
- 敏感信息被提交

**安全原则：宁可多检查，不能乱导入。**

### 13.2 安全校验流程

正确流程：
1. 用 AI 生成任务 Markdown
2. 用 validate-task.ps1 检查任务
3. 检查通过后用 import-task.ps1 导入
4. 导入成功后 worker 执行

### 13.3 哪些任务会被拒绝

以下情况校验失败，**不能导入**：

| 风险项 | 说明 |
|--------|------|
| 允许修改 project.godot | 会破坏整个项目配置 |
| 明确要求删除文件 | 不可逆，会丢失代码 |
| 明确要求移动文件 | 会破坏引用关系 |
| 出现 API Key | 会被提交到仓库 |
| 任务级别为「危险」 | 需要人工确认 |
| 缺少「禁止修改」 | 没有安全边界 |
| 缺少「安全规则」 | 没有约束 |

### 13.4 大改和危险任务

- **大改任务**：需要人工确认，不能自动执行
- **危险任务**：禁止自动导入，需要拆分

如果有大改或危险需求，先拆成多个小改任务。

### 13.5 默认禁止修改

每个任务必须包含以下禁止项：
```
project.godot
scripts/autoload/存档管理器.gd
scripts/autoload/全局状态.gd
删除文件
移动文件
写入 API Key
```

### 13.6 校验失败怎么办

如果校验失败：
1. 查看校验输出的错误信息
2. 修复缺失的字段或危险内容
3. 重新校验直到通过
4. 再导入 inbox

**不要强行导入不合格的任务。**

### 13.7 校验命令回顾

校验任务：
```powershell
powershell -ExecutionPolicy Bypass -File C:/rpg/auto/scripts/validate-task.ps1 -TaskFile "C:/Users/adday/Desktop/task.md"
```

导入任务：
```powershell
powershell -ExecutionPolicy Bypass -File C:/rpg/auto/scripts/import-task.ps1 -Project shengong -Source "C:/Users/adday/Desktop/task.md"
```

---

## 14. 系统语言策略说明

### 核心规则

| 层面 | 使用语言 | 原因 |
|------|----------|------|
| PowerShell 脚本 | English | 避免编码问题导致 ParserError |
| 脚本变量、函数名 | English | 保证运行稳定 |
| 脚本输出信息 | English | 避免中文在控制台乱码 |
| JSON 配置键 | English | 跨平台兼容 |
| README 文档 | Chinese | 方便你阅读 |
| 任务 Markdown 正文 | Chinese | 你写任务时用中文 |
| 未来 Web 控制台 | Chinese | 面向用户的界面 |

### 角色代号对照

| 内部代号 | 文件名中使用 | 你的任务中写 |
|----------|-------------|-------------|
| project_manager | PM | 项目经理 |
| engineer | GODOT | 游戏工程师 |
| content_writer | STORY | 剧情主笔 |
| tester | TEST | 测试验收 |
| safety_reviewer | SAFE | 安全审查 |

**简单说：你写任务用中文，脚本运行用英文，各不干扰。**

---

## 15. 模型配置说明

### 15.1 模型优先级策略

**纯 API 模式：DeepSeek V4 Flash**

```
所有角色统一使用 DeepSeek V4 Flash API：
  deepseek/deepseek-v4-flash
```

### 15.2 当前模型分配

| 用途 | 模型 |
|------|------|
| 规划主力 | `deepseek/deepseek-v4-flash` |
| 深度规划 | `deepseek/deepseek-v4-flash` |
| 修改执行 | `deepseek/deepseek-v4-flash` |
| 文档执行 | `deepseek/deepseek-v4-flash` |
| 只读扫描 | `deepseek/deepseek-v4-flash` |
| 专家顾问 | `deepseek/deepseek-v4-flash` |

### 15.3 命令行覆盖

```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" `
    -Project shengong -MaxTasks 1 -DryRun `
    -Model "opencode/deepseek-v4-flash-free" -Variant "high"
```

### 15.4 模型使用规则

1. 当前使用 DeepSeek V4 Flash API（付费），需确保 API key 有效
2. API 模型失败后不要盲目重跑，先看日志
3. 夜间任务不使用 API（`allow_api_for_night_run: false`）
4. 如果 `--variant high` 不被支持，worker 会自动降级为仅使用 `--model`

### 15.5 project.json 配置

模型配置保存在 `C:/rpg/auto/projects/shengong/project.json`：

| 字段 | 说明 |
|------|------|
| executor_model | 自动执行模型（免费优先） |
| executor_variant | 推理强度 |
| scan_model | 只读扫描模型 |
| backup_executor_model | 备用模型 |
| expert_model | 专家顾问模型 |
| allow_api_for_auto_tasks | 是否允许自动任务调用付费 API |
| allow_api_for_night_run | 是否允许夜间调用 API |

---

## 16. worker DryRun 空跑验证

### 16.1 DryRun 是什么

DryRun 是 worker.ps1 的安全空跑模式。它模拟正式执行的全部过程，但**不移动文件、不调用 OpenCode、不执行任何真实操作**。

### 16.2 为什么正式执行前要先 DryRun

1. 检查 worker 能否正确识别 inbox 中的任务
2. 检查 lock 文件能否正常创建和释放
3. 确认任务不会被误处理
4. **P0 / P1 / 中改 / 大改任务必须先 DryRun**

### 16.3 常用命令

查看当前状态：
```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\status.ps1" -Project shengong
```

空跑验证（安全）：
```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" -Project shengong -MaxTasks 1 -DryRun
```

正式执行单任务：
```powershell
powershell -ExecutionPolicy Bypass -File "C:\rpg\auto\scripts\worker.ps1" -Project shengong -MaxTasks 1
```

查看最新日志：
```powershell
Get-ChildItem "C:\rpg\auto\projects\shengong\logs" -Filter "*.log" | Sort-Object LastWriteTime -Descending | Select-Object -First 1 | ForEach-Object { Get-Content $_.FullName -Tail 20 -Encoding UTF8 }
```

### 16.4 DryRun 验证清单

执行 DryRun 后检查：
- [ ] inbox 文件未被移动
- [ ] running 中无新增任务
- [ ] worker.lock 已释放
- [ ] 日志已记录 DryRun 行为

DryRun 验证通过后再正式执行任务。

---

## 17. Token 成本分析：直接对话 vs 自动系统

### 17.1 单次任务 Token 消耗对比

| 环节 | 直接对话 | 自动系统 |
|------|---------|---------|
| 创建任务 | — | ~500 tokens（生成 task.md） |
| worker 调度 | — | PowerShell 执行，0 token |
| opencode run | — | ~3,500 tokens（新会话） |
| **单任务总计** | **~3,000–50,000+ tokens** | **~4,000 tokens** |

### 17.2 核心差异：历史累积

**直接对话** — 所有历史在上下文中堆积：
- 第1个任务：~3,000 tokens/turn × 5 轮 = ~15,000
- 第5个任务：~18,000 tokens/turn × 5 轮 = ~90,000
- 第10个任务：~33,000 tokens/turn × 5 轮 = ~165,000

**自动系统** — 每次 `opencode run` 是独立会话：
- 无论第几个任务，始终 ~4,000 tokens/任务
- 任务之间不共享上下文，不累积

### 17.3 量化对比（10 个任务后）

| 指标 | 直接对话 | 自动系统 |
|------|---------|---------|
| 累计消耗 | ~900,000 tokens | ~40,000 tokens |
| 倍数 | — | **~22.5 倍节省** |

### 17.4 自动系统的额外开销

- 任务创建仍消耗对话 token（每次 ~500）
- 失败任务需复盘任务（额外 ~500 tokens + 一次 opencode run）
- 但以上远小于历史累积膨胀

### 17.5 适用场景建议

| 场景 | 推荐方式 |
|------|---------|
| 1–3 个简单任务，一次性 | 直接对话更方便 |
| 持续开发，10+ 任务 | 自动系统，token 成本上有压倒性优势 |
| 任务执行失败需分析 | 自动系统，独立复盘不污染上下文 |

### 17.6 当前循环配置（API 模式）

接入 DeepSeek V4 Flash API 后取消限流等待，循环间隔大幅缩短：

| 参数 | 值 | 说明 |
|------|-----|------|
| 循环间隔 | 5 秒 | 每轮间隔（原 60s） |
| Worker 冷却 | 1 秒 | 任务完成后等待（原 20s） |
| Planner 冷却 | 1 秒 | 规划完成后等待（原 180s） |
| Planner 模式 | continuous | 不限制调用频率（原 rate_limited） |
| 失败熔断阈值 | 3/5/10 | 宽松（原 1/2/3） |
| 大改任务 | 允许执行 | 原禁止自动执行 |

---

## 附录：常用路径速查

| 名称 | 路径 |
|------|------|
| auto 本体 | `C:/rpg/auto` |
| 深宫项目 | `C:/rpg/auto/projects/shengong` |
| Godot 项目 | `C:/rpg/深宫惊鸿系统框架` |
| 任务入口 | `C:/rpg/auto/projects/shengong/inbox` |
| 执行中 | `C:/rpg/auto/projects/shengong/running` |
| 已完成 | `C:/rpg/auto/projects/shengong/done` |
| 失败 | `C:/rpg/auto/projects/shengong/failed` |
| 日志 | `C:/rpg/auto/projects/shengong/logs` |
| 复盘 | `C:/rpg/auto/projects/shengong/reviews` |
| 候选任务 | `C:/rpg/auto/projects/shengong/next_tasks` |
| 项目配置 | `C:/rpg/auto/projects/shengong/project.json` |

---

> **最后提醒：**
> - 先让 AI 生成清楚任务
> - 再导入 inbox
> - 再让 worker 执行
> - 每一步都要能追踪、能复盘、能停止
> - 不要让 AI 自由发挥
> - 不要让 worker 失控运行
> - 不要把 API 当自动工人