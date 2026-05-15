const fs = require('fs')
const path = require('path')

const PROJECT_ROOT = 'C:/rpg/auto/projects/shengong'

const DIR_MAP = {
  pending: '待确认',
  inbox: '待执行',
  running: '执行中',
  done: '已完成',
  failed: '失败',
  next_tasks: '候选任务',
}

function getCounts() {
  const counts = {}
  for (const [dir, _status] of Object.entries(DIR_MAP)) {
    const dirPath = path.join(PROJECT_ROOT, dir)
    counts[dir] = _countMdFiles(dirPath)
  }
  counts.logs = _countLogFiles(path.join(PROJECT_ROOT, 'logs'))
  return counts
}

function _countMdFiles(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return 0
    return fs.readdirSync(dirPath).filter(f => f.endsWith('.md')).length
  } catch { return 0 }
}

function _countLogFiles(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return 0
    return fs.readdirSync(dirPath).filter(f => f.endsWith('.log')).length
  } catch { return 0 }
}

function getAllTasks() {
  const tasks = []
  for (const [dir, status] of Object.entries(DIR_MAP)) {
    const dirPath = path.join(PROJECT_ROOT, dir)
    try {
      if (!fs.existsSync(dirPath)) continue
      const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'))
      for (const file of files) {
        const fullPath = path.join(dirPath, file)
        const stat = fs.statSync(fullPath)
        const content = fs.readFileSync(fullPath, 'utf-8')
        tasks.push(_parseTask(file, fullPath, content, status, stat.mtime))
      }
    } catch { continue }
  }
  tasks.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
  return tasks
}

function _parseTask(fileName, fullPath, content, status, mtime) {
  const lines = content.split('\n')
  let title = fileName.replace('.md', '')
  let taskId = ''
  let level = '未知'
  let priority = '未知'
  let owner = '未知'
  let summary = ''

  for (const line of lines) {
    const s = line.trim()
    if (s.startsWith('# 任务：') || s.startsWith('# 任务:')) {
      title = s.replace(/# /, '').replace(/任务[：:]/, '').trim()
    } else if (s.startsWith('> 任务ID:')) {
      taskId = s.replace('> 任务ID:', '').trim()
    } else if (s.startsWith('> 任务ID：')) {
      taskId = s.replace('> 任务ID：', '').trim()
    } else if (s.match(/\\*\\*任务ID\\*\\*/)) {
      taskId = s.split('|')[2]?.trim() || ''
    } else if (s.match(/\\*\\*任务级别\\*\\*/)) {
      level = s.split('|')[2]?.trim() || '未知'
    } else if (s.match(/\\*\\*优先级\\*\\*/)) {
      priority = s.split('|')[2]?.trim() || '未知'
    } else if (s.match(/\\*\\*负责人\\*\\*/)) {
      owner = s.split('|')[2]?.trim() || '未知'
    }
    if (!summary && s.length > 0 && !s.startsWith('#') && !s.startsWith('>') && !s.startsWith('|') && !s.startsWith('-') && !s.startsWith('`')) {
      summary = s.slice(0, 80)
    }
  }

  if (content.includes('> 任务ID:')) {
    const match = content.match(/> 任务ID[：:]\s*(\S+)/)
    if (match) taskId = match[1]
  }

  return {
    id: taskId || fileName.replace('.md', ''),
    title,
    status,
    level,
    priority,
    owner,
    path: fullPath,
    fileName,
    updatedAt: mtime ? mtime.toISOString() : new Date().toISOString(),
    summary,
    markdown: content,
  }
}

function getTaskByPath(encodedPath) {
  const decoded = decodeURIComponent(encodedPath)
  const normalized = path.normalize(decoded)
  if (normalized.includes('..') || normalized.includes('~')) {
    throw new Error('路径包含非法字符（.. 或 ~）')
  }
  const resolved = path.resolve(normalized)
  if (!resolved.startsWith(PROJECT_ROOT + path.sep) && resolved !== PROJECT_ROOT) {
    throw new Error('路径超出允许范围')
  }
  if (!fs.existsSync(resolved)) {
    throw new Error('文件不存在')
  }
  const content = fs.readFileSync(resolved, 'utf-8')
  return { content, path: resolved }
}

function getTasksByDir(dirName, statusLabel) {
  const dirPath = path.join(PROJECT_ROOT, dirName)
  const tasks = []
  try {
    if (!fs.existsSync(dirPath)) return tasks
    const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'))
    const taskWriter = require('./taskWriter.cjs')
    for (const file of files) {
      const fullPath = path.join(dirPath, file)
      const stat = fs.statSync(fullPath)
      const content = fs.readFileSync(fullPath, 'utf-8')
      const task = _parseTask(file, fullPath, content, statusLabel, stat.mtime)
      if (dirName === 'pending') {
        task.validation = taskWriter.validateTask(content)
      }
      tasks.push(task)
    }
  } catch { /* ignore */ }
  tasks.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
  return tasks
}

module.exports = { getCounts, getAllTasks, getTaskByPath, getTasksByDir, PROJECT_ROOT }
