# AutoDev Studio

AutoDev 自动开发系统的独立控制台 UI。

## 安装依赖

```bash
cd C:/rpg/auto/ui
npm install
```

## 启动方式

### 一键启动（推荐）

```bash
cd C:/rpg/auto/ui
npm run dev:all
```

同时启动 API 服务 (http://localhost:3721) 和前端 (http://localhost:5173)。

### 分别启动

```bash
# 终端 1：启动 API
npm run server

# 终端 2：启动前端
npm run dev
```

## 路由列表

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | 首页仪表盘 | 统计卡片 + 最近任务 |
| `/projects` | 项目列表 | 项目卡片（假数据） |
| `/tasks` | 任务列表 | 真实任务，支持筛选 |
| `/tasks/:taskKey` | 任务详情 | 完整 Markdown + 摘要 |
| `/drafts` | 草稿箱 | 草稿任务列表 |
| `/logs` | 日志 | 真实日志文件列表 |
| `/logs/:logKey` | 日志详情 | 完整日志内容 |
| `/ui-editor` | UI 编辑器 | 布局参数编辑示例 |
| `/settings` | 设置 | 路径和模型配置 |

## 当前版本特性

- v0.2.1
- 通过 Express API 读取真实任务和日志
- react-router-dom 路由导航，浏览器前进/后退支持
- 任务详情独立页面
- 日志详情独立页面
- 只读模式，不修改任何任务文件
- 不会启动 worker，不会修改自动化系统本体

## v0.3.0 待确认机制

1. 用户在 GPT 中生成标准任务 Markdown
2. 粘贴到 auto 的「待确认」页面
3. auto 自动检查任务格式和安全规则（是否含 project.godot、禁止删除文件等）
4. 保存到 `pending` 目录
5. 用户审查后点击「确认进入队列」→ 写入 `inbox`
6. worker 后续执行

**本版本说明：**
- 不会启动 worker
- 不会删除 pending 原文件
- 只新增 pending 和 inbox 写入能力，其他目录仍然只读

## 任务状态命名

| 目录 | UI 显示 | 说明 |
|------|---------|------|
| pending | 待确认 | GPT 生成，用户尚未批准 |
| inbox | 待执行 | 已确认，等待 worker 执行 |
| running | 执行中 | worker 正在执行 |
| done | 已完成 | 执行成功 |
| failed | 失败 | 执行失败 |
| next_tasks | 候选任务 | 草稿或候选 |

## 技术栈

- React 19 + TypeScript
- Vite 8
- react-router-dom 7
- Express 5（本地 API）
