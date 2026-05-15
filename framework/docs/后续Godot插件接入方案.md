# 后续 Godot 插件接入方案

## 插件职责

Godot 插件作为可视化前端，不直接替代 AutoBridge。

## 读取配置

### 读取 active_project
从 `C:\rpg\auto\config.json` 读取：
```json
{
  "active_project": "shengong"
}
```

### 读取项目 profile
从 `C:\rpg\auto\projects\{active_project}\project.json` 读取：
- project_id
- project_name
- project_root
- project_type
- protected_paths

## 插件功能

### 1. 创建任务
- 用户在 Godot 内点击"创建任务"
- 插件写入任务到 `inbox/`
- AutoBridge 轮询到并执行

### 2. 查看状态
- 读取 `projects\{active_project}\done/failed/running`
- 在 Godot 内显示任务状态面板

### 3. 打开日志
- 读取 `projects\{active_project}\logs\`
- 在 Godot 内显示日志内容

## 后续可扩展功能

1. **任务清单**：自动同步项目任务列表
2. **开发文档**：自动读取/更新 `开发文档.md`
3. **项目状态**：自动读取/更新 `项目状态.md`
4. **验收报告**：自动生成验收记录

## 限制

- 插件不直接调用 AI
- 插件不直接修改项目文件
- 插件只通过 inbox 触发 AutoBridge