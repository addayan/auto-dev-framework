const fs = require('fs')
const path = require('path')

const PROJECT_ROOT = 'C:/rpg/auto/projects/shengong'
const PENDING_DIR = path.join(PROJECT_ROOT, 'pending')

function _ensureDir(dir) { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }) }

const RISK_LEVELS = {
  '只读/文档': '只读',
  'UI/前端': '小改',
  'API/写入': '中改',
  'worker/队列': '中改',
  '危险操作': '只读',
}
const RISK_ROLES = {
  '只读/文档': '项目经理',
  'UI/前端': '前端工程师',
  'API/写入': '全栈工程师',
  'worker/队列': '系统工程师',
  '危险操作': '安全审查',
}

function _safeFileName(text, prefix = 'BATCHTASK') {
  const title = text.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'untitled'
  const now = new Date()
  const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
  return `${prefix}_${ts}_${title}.md`
}

function _safetyBlock() {
  return `- [ ] 不允许删除文件\n- [ ] 不允许移动文件\n- [ ] 不允许修改 C:/rpg/auto/scripts\n- [ ] 不允许修改 worker.ps1\n- [ ] 不允许写入 API Key\n- [ ] 修改后必须输出变更报告\n- [ ] 有效修改必须记录 CHANGELOG\n`
}

function _genTaskMd(title, type, batchName, seq, riskType, goal) {
  const level = type === '阶段检查任务' || type === '最终总结任务' ? '只读' : (RISK_LEVELS[riskType] || '小改')
  const mainRole = type === '阶段检查任务' ? '测试验收' : type === '最终总结任务' ? '项目经理' : (RISK_ROLES[riskType] || '游戏工程师')
  const collabRoles = type === '阶段检查任务' ? '安全审查' : type === '最终总结任务' ? '测试验收、安全审查' : '安全审查、测试验收'

  let md = `# 任务：${title}\n\n`
  md += `> 任务ID: BATCH-${seq.toString().padStart(3,'0')} | 批次: ${batchName} | 类型: ${type} | 级别: ${level}\n\n`
  md += `---\n\n## 1. 基本信息\n\n`
  md += `| 项目 | 内容 |\n| --- | --- |\n`
  md += `| **任务标题** | ${title} |\n`
  md += `| **批次名称** | ${batchName} |\n`
  md += `| **批次序号** | ${seq} |\n`
  md += `| **任务类型** | ${type} |\n`
  md += `| **任务级别** | ${level} |\n`
  md += `| **优先级** | 中 |\n`
  md += `| **负责人** | 待分配 |\n`
  md += `| **项目根目录** | \`${PROJECT_ROOT}\` |\n\n`
  md += `---\n\n## 2. 目标\n\n${goal || title}\n\n---\n\n`
  md += `## 3. 主角色\n\n${mainRole}\n\n---\n\n`
  md += `## 4. 协作角色\n\n${collabRoles}\n\n---\n\n`
  md += `## 5. 允许修改\n\n- res://scripts/**/*.gd\n- res://scenes/**/*.tscn\n`
  if (type === '阶段检查任务' || type === '最终总结任务') {
    md += `- res://docs/**/*.md\n- res://CHANGELOG.md\n`
  }
  md += `\n---\n\n## 6. 禁止修改\n\n- project.godot\n- C:/rpg/auto/**\n- 删除文件\n- 移动文件\n- 写入 API Key\n`
  if (type === '阶段检查任务' || type === '最终总结任务') {
    md += `- 修改任何代码文件\n`
  }
  md += `\n---\n\n## 7. 安全规则\n\n${_safetyBlock()}\n`
  if (type === '阶段检查任务') {
    md += `- [ ] 本任务为只读检查，禁止修改任何文件\n`
  }
  if (type === '最终总结任务') {
    md += `- [ ] 本任务为只读总结，禁止修改任何文件\n`
  }
  md += `\n---\n\n## 8. 验收标准\n\n- [ ] 功能正常\n- [ ] 未破坏现有功能\n- [ ] 变更报告已输出\n`
  if (type === '阶段检查任务') {
    md += `- [ ] 检查本组任务完成情况\n- [ ] 检查是否有越权修改\n- [ ] 检查是否有错误日志\n- [ ] 检查 CHANGELOG 是否更新\n`
  }
  if (type === '最终总结任务') {
    md += `- [ ] 总结批次完成情况\n- [ ] 记录失败项\n- [ ] 记录风险\n- [ ] 提出下一批建议\n`
  }
  md += `\n---\n\n## 9. 输出要求\n\n- 变更报告\n- 更新 CHANGELOG\n`
  if (type === '最终总结任务') {
    md += `- 批次总结报告\n- 下一批规划建议\n`
  }
  return md
}

function splitSave(batchName, riskType, tasks) {
  _ensureDir(PENDING_DIR)
  const saved = []
  const failed = []

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i]
    try {
      if (!t.title || !t.markdown) {
        failed.push({ index: i, error: '缺少标题或 Markdown' })
        continue
      }
      const fileName = _safeFileName(t.title)
      const filePath = path.join(PENDING_DIR, fileName)
      fs.writeFileSync(filePath, t.markdown, 'utf-8')
      saved.push({ fileName, path: filePath, title: t.title, type: t.type })
    } catch (e) {
      failed.push({ index: i, error: e.message })
    }
  }

  return { success: true, saved, failed, batchName }
}

function splitPreview(batchName, riskType, tasks) {
  const result = []
  let seq = 0

  for (const task of tasks) {
    seq++
    const title = task.title || task
    const type = task.type || '普通任务'
    const goal = task.goal || title
    const markdown = _genTaskMd(title, type, batchName, seq, riskType, goal)
    result.push({ seq, title, type, level: RISK_LEVELS[riskType] || '小改', mainRole: RISK_ROLES[riskType] || '游戏工程师', isReadonly: type === '阶段检查任务' || type === '最终总结任务', goal, markdown })
  }

  return result
}

module.exports = { splitSave, splitPreview }
