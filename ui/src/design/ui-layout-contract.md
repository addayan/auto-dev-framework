# AutoDev Studio UI 布局合同

> 版本: v1.0
> 最后更新: 2026-05-14

## 根布局不可随意改

- 根组件为 `MainLayout`，所有页面必须通过 `MainLayout` 切换
- 不允许在页面级别独立使用 `<BrowserRouter>` 或 `<Router>`
- 路由统一在 `App.tsx` 中管理

## 左侧导航统一管理

- 导航项统一在 `MainLayout` 的 `navItems` 数组中定义
- 每个页面不得自行渲染左侧栏
- 导航项顺序：首页、项目、任务、草稿、日志、UI编辑器、设置
- 导航项图标统一使用文本 emoji

## 顶部栏统一管理

- 顶部栏由 `MainLayout` 统一渲染
- 每个页面不得自行渲染顶部区域
- 顶部栏包含：项目名称、系统状态、刷新按钮

## 任务卡片统一使用 TaskCard

- 所有任务列表必须使用 `TaskCard` 组件
- `TaskCard` 位于 `src/components/TaskCard.tsx`
- 卡片格式：状态徽标 + 标题 + 元信息 + 操作按钮
- 不允许页面单独实现不同样式的任务卡片

## 状态标签统一使用 StatusBadge

- 所有任务状态显示必须使用 `StatusBadge` 组件
- `StatusBadge` 位于 `src/components/StatusBadge.tsx`
- 状态颜色统一：待执行=蓝色，执行中=黄色，已完成=绿色，失败=红色，草稿=灰色
- 不允许页面单独实现状态颜色

## 不允许写死大宽度

- 所有页面容器宽度使用 `100%` 或 `auto`
- 不允许设置 `width: 900px` `max-width: 1200px` 等固定值
- 使用 CSS flex/grid 自适应布局

## 不允许按钮横向无限排列

- 按钮组使用 `flex-wrap: wrap` 或 Grid 布局
- 每行最多 3 个按钮
- 按钮宽度不超过 200px

## 修改约束

- 修改某个页面时不得影响其他页面的布局和样式
- 页面样式使用 CSS Modules 或 scoped styles
- 公共样式统一放在 `src/index.css`
- `components/` 目录下的组件为共享组件，修改需全局评估
