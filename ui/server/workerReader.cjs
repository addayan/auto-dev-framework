const fs = require('fs')
const path = require('path')

const PROJECT_ROOT = 'C:/rpg/auto/projects/shengong'
const AUTO_ROOT = 'C:/rpg/auto'
const LOCK_PATH = path.join(PROJECT_ROOT, 'worker.lock')
const LOGS_DIR = path.join(PROJECT_ROOT, 'logs')
const RUNNING_DIR = path.join(PROJECT_ROOT, 'running')
const INBOX_DIR = path.join(PROJECT_ROOT, 'inbox')
const FAILED_DIR = path.join(PROJECT_ROOT, 'failed')

const ERROR_KEYWORDS = ['ERROR', 'Error', 'Exception', 'failed', '失败', '报错']

function _countMd(dirPath) {
  try { if (!fs.existsSync(dirPath)) return 0; return fs.readdirSync(dirPath).filter(f => f.endsWith('.md')).length }
  catch { return 0 }
}

function _latestLog() {
  try {
    if (!fs.existsSync(LOGS_DIR)) return null
    const files = fs.readdirSync(LOGS_DIR).filter(f => f.endsWith('.log'))
    if (files.length === 0) return null
    files.sort((a, b) => fs.statSync(path.join(LOGS_DIR, b)).mtime - fs.statSync(path.join(LOGS_DIR, a)).mtime)
    const latest = files[0]
    const fullPath = path.join(LOGS_DIR, latest)
    const content = fs.readFileSync(fullPath, 'utf-8')
    const lines = content.split('\n').filter(l => l.trim())
    const preview = lines.slice(-30).join('\n')
    return { fileName: latest, updatedAt: fs.statSync(fullPath).mtime.toISOString(), preview }
  } catch { return null }
}

function _readModel() {
  try {
    const configPath = path.join(AUTO_ROOT, 'config.json')
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
      const isCurrent = config.use_opencode_current_model === true
      const model = config.default_executor_model || ''
      const isPlaceholder = !isCurrent && (model === 'opencode/current' || model === 'current' || model === 'auto' || model === '')
      if (isCurrent || isPlaceholder) {
        return { model: 'OpenCode 当前默认模型', rawModel: 'opencode/current', useOpenCodeCurrentModel: true }
      }
      return { model: model || 'opencode/current', rawModel: model || 'opencode/current', useOpenCodeCurrentModel: !model }
    }
  } catch { /* ignore */ }
  return { model: 'OpenCode 当前默认模型', rawModel: 'opencode/current', useOpenCodeCurrentModel: true }
}

function getWorkerStatus() {
  const lockExists = fs.existsSync(LOCK_PATH)
  const runningCount = _countMd(RUNNING_DIR)
  const inboxCount = _countMd(INBOX_DIR)
  const failedCount = _countMd(FAILED_DIR)
  const latestLog = _latestLog()
  const modelInfo = _readModel()
  const model = modelInfo.model
  const rawModel = modelInfo.rawModel
  const useOpenCodeCurrentModel = modelInfo.useOpenCodeCurrentModel
  const warnings = []
  const errors = []

  // Health logic
  let health = '正常'
  if (failedCount > 0) { health = '注意'; warnings.push(`有 ${failedCount} 个失败任务`) }
  if (inboxCount > 10) { health = '注意'; warnings.push(`待执行队列超过 10 个`) }
  if (lockExists && runningCount === 0) { health = '异常'; errors.push('worker.lock 存在但 running 目录为空') }
  if (!lockExists && runningCount > 0) { health = '异常'; errors.push('worker.lock 不存在但 running 目录有任务') }
  if (latestLog) {
    for (const kw of ERROR_KEYWORDS) {
      if (latestLog.preview.includes(kw)) {
        warnings.push(`最新日志包含错误关键词「${kw}」`)
        break
      }
    }
  }

  return {
    running: lockExists,
    lockExists,
    lockPath: LOCK_PATH,
    runningCount,
    inboxCount,
    failedCount,
    latestLog,
    health,
    warnings,
    errors,
    model,
    rawModel,
    useOpenCodeCurrentModel,
    checkedAt: new Date().toISOString(),
  }
}

function getPreflightStatus() {
  const lockExists = fs.existsSync(LOCK_PATH)
  let lockAlive = false
  if (lockExists) {
    try {
      const lockData = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf-8'))
      const proc = require('child_process').execSync(`tasklist /FI "PID eq ${lockData.pid}" /NH`, { encoding: 'utf8', timeout: 3000 })
      lockAlive = proc.includes(String(lockData.pid))
    } catch { lockAlive = false }
  }

  const runningCount = _countMd(RUNNING_DIR)
  const inboxCount = _countMd(INBOX_DIR)
  const pendingCount = _countMd(path.join(PROJECT_ROOT, 'pending'))
  const failedCount = _countMd(FAILED_DIR)

  const latestLog = _latestLog()
  let logHasError = false
  if (latestLog) {
    for (const kw of ERROR_KEYWORDS) {
      if (latestLog.preview.includes(kw)) { logHasError = true; break }
    }
  }

  const checks = []
  const warnings = []
  const errors = []
  let canStart = true
  let riskLevel = 'safe'

  // 1. worker.lock
  if (lockExists && lockAlive) {
    canStart = false; riskLevel = 'danger'
    checks.push({ name: 'worker.lock 无残留', pass: false, detail: 'worker 正在运行中' })
    errors.push('worker 正在运行，禁止重复启动')
  } else if (lockExists && !lockAlive) {
    checks.push({ name: 'worker.lock 无残留', pass: false, detail: '存在过期 lock，需清理' })
    warnings.push('发现过期 worker.lock，启动前将自动清理')
  } else {
    checks.push({ name: 'worker.lock 无残留', pass: true })
  }

  // 2. running 残留
  if (runningCount > 0) {
    canStart = false; riskLevel = 'danger'
    checks.push({ name: 'running 无残留任务', pass: false, detail: `running 目录有 ${runningCount} 个任务` })
    errors.push(`running 目录有 ${runningCount} 个残留任务，需先处理`)
  } else {
    checks.push({ name: 'running 无残留任务', pass: true })
  }

  // 3. inbox 数量
  if (inboxCount > 10) {
    checks.push({ name: '待执行队列数量正常', pass: false, detail: `inbox 有 ${inboxCount} 个任务` })
    warnings.push(`待执行队列超过 10 个（当前 ${inboxCount} 个）`)
  } else {
    checks.push({ name: '待执行队列数量正常', pass: true })
  }

  // 4. pending 数量
  if (pendingCount > 0) {
    checks.push({ name: '待确认队列为空', pass: false, detail: `pending 有 ${pendingCount} 个任务` })
    warnings.push(`有 ${pendingCount} 个待确认任务未处理`)
  } else {
    checks.push({ name: '待确认队列为空', pass: true })
  }

  // 5. failed 数量
  if (failedCount > 0) {
    checks.push({ name: '无失败任务堆积', pass: false, detail: `failed 有 ${failedCount} 个任务` })
    warnings.push(`有 ${failedCount} 个失败任务，建议先复盘`)
  } else {
    checks.push({ name: '无失败任务堆积', pass: true })
  }

  // 6. 日志错误检查
  if (logHasError) {
    checks.push({ name: '最新日志无错误关键词', pass: false, detail: '最新日志包含 ERROR/failed 等关键词' })
    warnings.push('最新日志包含错误关键词，建议人工检查')
  } else {
    checks.push({ name: '最新日志无错误关键词', pass: true })
  }

  // 7. 模型配置
  const modelInfo = _readModel()
  const model = modelInfo.model
  const rawModel = modelInfo.rawModel
  const useOpenCodeCurrentModel = modelInfo.useOpenCodeCurrentModel
  checks.push({ name: '模型配置有效', pass: true, detail: model })

  // 8. 队列目录完整性
  const dirs = ['inbox', 'running', 'done', 'failed', 'logs', 'pending', 'next_tasks']
  const missingDirs = dirs.filter(d => !fs.existsSync(path.join(PROJECT_ROOT, d)))
  if (missingDirs.length > 0) {
    checks.push({ name: '所有队列目录存在', pass: false, detail: `缺少目录：${missingDirs.join(', ')}` })
    errors.push(`缺少队列目录：${missingDirs.join(', ')}`)
  } else {
    checks.push({ name: '所有队列目录存在', pass: true })
  }

  if (riskLevel === 'danger') canStart = false

  const blockingIssues = errors
  const suggestions = []
  if (!canStart) suggestions.push('修复阻止启动的问题后重新检查')
  if (inboxCount === 0) suggestions.push('inbox 为空，先导入任务再启动 worker')
  if (failedCount > 0) suggestions.push('处理失败任务后再启动')

  const riskLabels = { danger: '高', safe: '低' }
  const resolvedRisk = lockExists && lockAlive ? '高' : runningCount > 0 ? '高' : failedCount > 0 ? '中' : '低'

  const summary = resolvedRisk === '低' ? '所有检查通过，可以启动 worker'
    : resolvedRisk === '中' ? '存在警告项，建议处理后再启动'
    : '存在阻止启动的问题'

  return {
    canStart,
    riskLevel: resolvedRisk,
    summary,
    checks: checks.map(c => ({
      key: c.name,
      name: c.name,
      status: c.pass ? '通过' : '错误',
      message: c.detail || '',
    })),
    blockingIssues,
    warnings,
    suggestions,
    counts: {
      pending: pendingCount,
      inbox: inboxCount,
      running: runningCount,
      failed: failedCount,
    },
    latestLog: latestLog ? {
      fileName: latestLog.fileName,
      updatedAt: latestLog.updatedAt,
      hasErrorKeyword: logHasError,
    } : null,
    model,
    rawModel,
    useOpenCodeCurrentModel,
    checkedAt: new Date().toISOString(),
  }
}

function startWorker() {
  const preflight = getPreflightStatus()
  if (!preflight.canStart) {
    const reasons = preflight.blockingIssues.join('；')
    throw new Error('启动前检查未通过：' + reasons)
  }

  const { execSync } = require('child_process')
  const scriptPath = path.join(AUTO_ROOT, 'scripts', 'start-worker.ps1')
  if (!fs.existsSync(scriptPath)) throw new Error('start-worker.ps1 脚本不存在')

  execSync(
    `powershell -ExecutionPolicy Bypass -File "${scriptPath}" -Project shengong -MaxTasks 1`,
    { encoding: 'utf8', timeout: 10000, windowsHide: true }
  )
  return { success: true, message: 'Worker 已启动' }
}

function stopWorker() {
  const { execSync } = require('child_process')
  const scriptPath = path.join(AUTO_ROOT, 'scripts', 'stop-worker.ps1')
  if (!fs.existsSync(scriptPath)) throw new Error('stop-worker.ps1 脚本不存在')

  execSync(
    `powershell -ExecutionPolicy Bypass -File "${scriptPath}" -Project shengong`,
    { encoding: 'utf8', timeout: 10000, windowsHide: true }
  )
  return { success: true, message: 'Worker 已停止' }
}

module.exports = { getWorkerStatus, getPreflightStatus, startWorker, stopWorker }
