const express = require('express')
const cors = require('cors')
const path = require('path')
const fs = require('fs')
const taskReader = require('./taskReader.cjs')
const logReader = require('./logReader.cjs')
const taskWriter = require('./taskWriter.cjs')
const workerReader = require('./workerReader.cjs')
const preflightReader = require('./preflightReader.cjs')
const batchSplitter = require('./batchSplitter.cjs')
const collabReader = require('./collabReader.cjs')

const app = express()
const PORT = 3721

app.use(cors())
app.use(express.json({ limit: '5mb' }))

// GET /api/status
app.get('/api/status', (req, res) => {
  try {
    const counts = taskReader.getCounts()
    res.json({
      projectName: '深宫惊鸿',
      autoRoot: 'C:/rpg/auto',
      projectRoot: taskReader.PROJECT_ROOT,
      counts,
    })
  } catch (e) {
    res.status(500).json({ error: '读取状态失败：' + e.message })
  }
})

// GET /api/tasks
app.get('/api/tasks', (req, res) => {
  try {
    const tasks = taskReader.getAllTasks()
    res.json(tasks)
  } catch (e) {
    res.status(500).json({ error: '读取任务失败：' + e.message })
  }
})

// GET /api/tasks/search
app.get('/api/tasks/search', (req, res) => {
  try {
    const q = (req.query.q || '').toLowerCase().trim()
    if (!q) return res.json([])
    const all = taskReader.getAllTasks()
    const matched = all.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.fileName.toLowerCase().includes(q) ||
      (t.summary || '').toLowerCase().includes(q) ||
      (t.markdown || '').toLowerCase().includes(q)
    )
    res.json(matched.slice(0, 50))
  } catch (e) {
    res.status(500).json({ error: '搜索失败：' + e.message })
  }
})

// GET /api/tasks/data
app.get('/api/tasks/data', (req, res) => {
  const filePath = req.query.path
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: '请提供 path 参数' })
  }
  try {
    const result = taskReader.getTaskByPath(filePath)
    res.json(result)
  } catch (e) {
    res.status(403).json({ error: e.message })
  }
})

// GET /api/logs
app.get('/api/logs', (req, res) => {
  try {
    const logs = logReader.getLogs()
    res.json(logs)
  } catch (e) {
    res.status(500).json({ error: '读取日志失败：' + e.message })
  }
})

// GET /api/logs/data
app.get('/api/logs/data', (req, res) => {
  const filePath = req.query.path
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: '请提供 path 参数' })
  }
  try {
    const result = logReader.getLogByPath(filePath)
    res.json(result)
  } catch (e) {
    res.status(403).json({ error: e.message })
  }
})

// POST /api/pending/import
app.post('/api/pending/import', (req, res) => {
  try {
    const { markdown, source } = req.body
    if (!markdown) return res.status(400).json({ error: '内容不能为空' })
    const validation = taskWriter.validateTask(markdown)
    const result = taskWriter.importPending(markdown, source || 'gpt')
    res.json({ ...result, validation })
  } catch (e) {
    res.status(400).json({ error: '导入失败：' + e.message })
  }
})

// POST /api/pending/batch-confirm
app.post('/api/pending/batch-confirm', (req, res) => {
  try {
    const { paths } = req.body
    if (!paths || !Array.isArray(paths) || paths.length === 0) return res.status(400).json({ error: '请提供文件路径列表' })
    const results = []
    for (const filePath of paths) {
      try {
        const r = taskWriter.confirmPending(filePath)
        results.push({ path: filePath, success: true, fileName: r.fileName })
      } catch (e) {
        results.push({ path: filePath, success: false, error: e.message })
      }
    }
    res.json({ success: true, total: paths.length, successCount: results.filter(r => r.success).length, failCount: results.filter(r => !r.success).length, results })
  } catch (e) {
    res.status(400).json({ error: '批量确认失败：' + e.message })
  }
})

// POST /api/pending/confirm
app.post('/api/pending/confirm', (req, res) => {
  try {
    const { path: filePath } = req.body
    if (!filePath) return res.status(400).json({ error: '请提供文件路径' })
    const result = taskWriter.confirmPending(filePath)
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: '确认失败：' + e.message })
  }
})

// GET /api/pending
app.get('/api/pending', (req, res) => {
  try {
    const tasks = taskReader.getTasksByDir('pending', '待确认')
    res.json(tasks)
  } catch (e) {
    res.status(500).json({ error: '读取待确认任务失败：' + e.message })
  }
})

// POST /api/task/validate
app.post('/api/task/validate', (req, res) => {
  try {
    const { markdown } = req.body
    if (!markdown) return res.status(400).json({ error: '请提供 Markdown 内容' })
    const result = taskWriter.validateTask(markdown)
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: '检查失败：' + e.message })
  }
})

// GET /api/worker/status
app.get('/api/worker/status', (req, res) => {
  try {
    const status = workerReader.getWorkerStatus()
    res.json(status)
  } catch (e) {
    res.status(500).json({ error: '读取 worker 状态失败：' + e.message })
  }
})

// GET /api/worker/preflight
app.get('/api/worker/preflight', (req, res) => {
  try {
    const result = workerReader.getPreflightStatus()
    res.json(result)
  } catch (e) {
    res.status(500).json({ error: '启动前检查失败：' + e.message })
  }
})

// DELETE /api/worker/lock-cleanup
app.delete('/api/worker/lock-cleanup', (req, res) => {
  try {
    const lockPath = path.join(taskReader.PROJECT_ROOT, '..', '..', 'worker.lock')
    if (!fs.existsSync(lockPath)) throw new Error('lock 文件不存在')
    const content = JSON.parse(fs.readFileSync(lockPath, 'utf-8'))
    if (content.pid) {
      try { process.kill(content.pid, 0); throw new Error(`进程 ${content.pid} 仍在运行，不能清理`) } catch (e) {
        if (e.message && e.message.includes('仍在运行')) throw e
      }
    }
    fs.unlinkSync(lockPath)
    res.json({ success: true, message: '已清理僵尸 lock 文件' })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// POST /api/worker/start
app.post('/api/worker/start', (req, res) => {
  try {
    const result = workerReader.startWorker()
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// POST /api/worker/stop
app.post('/api/worker/stop', (req, res) => {
  try {
    const result = workerReader.stopWorker()
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// POST /api/batch-plan/split-preview
app.post('/api/batch-plan/split-preview', (req, res) => {
  try {
    const { batchName, riskType, tasks } = req.body
    if (!batchName || !tasks || !Array.isArray(tasks)) return res.status(400).json({ error: '请提供批次名称和任务列表' })
    const result = batchSplitter.splitPreview(batchName, riskType || 'UI/前端', tasks)
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: '拆分预览失败：' + e.message })
  }
})

// POST /api/batch-plan/split-save
app.post('/api/batch-plan/split-save', (req, res) => {
  try {
    const { batchName, riskType, tasks } = req.body
    if (!batchName || !tasks || !Array.isArray(tasks)) return res.status(400).json({ error: '请提供批次名称和任务列表' })
    const result = batchSplitter.splitSave(batchName, riskType || 'UI/前端', tasks)
    res.json(result)
  } catch (e) {
    res.status(400).json({ error: '保存失败：' + e.message })
  }
})

// GET /api/next-tasks
app.get('/api/next-tasks', (req, res) => {
  try {
    const tasks = taskReader.getTasksByDir('next_tasks', '候选任务')
    res.json(tasks)
  } catch (e) {
    res.status(500).json({ error: '读取候选任务失败：' + e.message })
  }
})

// PUT /api/tasks/save
app.put('/api/tasks/save', (req, res) => {
  try {
    const { path: filePath, content } = req.body
    if (!filePath) return res.status(400).json({ error: '请提供文件路径' })
    if (!content) return res.status(400).json({ error: '请提供文件内容' })
    const normalized = path.normalize(filePath)
    if (normalized.includes('..') || normalized.includes('~')) throw new Error('路径包含非法字符（.. 或 ~）')
    const resolved = path.resolve(normalized)
    if (!resolved.startsWith(taskReader.PROJECT_ROOT + path.sep) && resolved !== taskReader.PROJECT_ROOT) throw new Error('路径超出允许范围')
    if (!fs.existsSync(resolved)) throw new Error('文件不存在：' + resolved)
    fs.writeFileSync(resolved, content, 'utf-8')
    res.json({ success: true, message: '已保存：' + path.basename(resolved) })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// DELETE /api/tasks/delete
app.delete('/api/tasks/delete', (req, res) => {
  try {
    const { path: filePath } = req.body
    if (!filePath) return res.status(400).json({ error: '请提供文件路径' })
    const normalized = path.normalize(filePath)
    if (normalized.includes('..') || normalized.includes('~')) throw new Error('路径包含非法字符（.. 或 ~）')
    const resolved = path.resolve(normalized)
    const NEXT_TASKS_DIR = path.join(taskReader.PROJECT_ROOT, 'next_tasks')
    if (!resolved.startsWith(NEXT_TASKS_DIR + path.sep) && resolved !== NEXT_TASKS_DIR) throw new Error('路径超出允许范围（仅限 next_tasks 目录）')
    if (!fs.existsSync(resolved)) throw new Error('文件不存在：' + resolved)
    fs.unlinkSync(resolved)
    res.json({ success: true, message: '已删除：' + path.basename(resolved) })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// GET /api/collab/reports
app.get('/api/collab/reports', (req, res) => {
  try {
    const reports = collabReader.getReports()
    res.json(reports)
  } catch (e) {
    res.status(500).json({ error: '读取协作报告失败：' + e.message })
  }
})

app.listen(PORT, () => {
  console.log(`AutoDev Studio API 服务已启动：http://localhost:${PORT}`)
  console.log(`API 文档：`)
  console.log(`  GET /api/status          `)
  console.log(`  GET /api/tasks           `)
  console.log(`  GET /api/tasks/:path     `)
  console.log(`  GET /api/logs            `)
  console.log(`  GET /api/logs/:path      `)
})
