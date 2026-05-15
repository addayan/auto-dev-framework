# Planner 技能

## 职责

负责根据项目类型和日志生成下一步任务。

## 使用模型

- 默认：openai/gpt-5.4-fast
- 复杂时：openai/gpt-5.5

## 输出规则

1. 每轮最多生成 1 个立即执行任务
2. 可附带 1-3 个候选任务，但只能推荐 1 个执行
3. 不能生成大任务
4. 不能要求完整代码库
5. 不能修改 C:/rpg/auto/framework

## 任务边界

根据项目 profile 决定任务边界：
- 项目类型（project_type）
- 项目根目录（project_root）
- 允许修改范围（allow_* 字段）
- 保护路径（protected_paths）

## 工作流程

1. 读取最新运行日志
2. 分析任务完成状态
3. 判断是否继续
4. 生成下一个任务
5. 输出任务到 next_tasks 目录