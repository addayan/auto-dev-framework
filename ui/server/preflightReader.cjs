const fs = require('fs')
const path = require('path')

const PROJECT_ROOT = 'C:/rpg/auto/projects/shengong'
const ERROR_KWS = ['ERROR', 'Error', 'Exception', 'failed', '失败', '报错', 'ParserError']
const REQUIRED_DIRS = ['pending', 'inbox', 'running', 'done', 'failed', 'logs', 'next_tasks']

function _countMd(dirPath) {
  try { if (!fs.existsSync(dirPath)) return 0; return fs.readdirSync(dirPath).filter(f => f.endsWith('.md')).length }
  catch { return 0 }
}

function _latestLogInfo() {
  try {
    const logsDir = path.join(PROJECT_ROOT, 'logs')
    if (!fs.existsSync(logsDir)) return null
    const files = fs.readdirSync(logsDir).filter(f => f.endsWith('.log'))
    if (files.length === 0) return null
    files.sort((a, b) => fs.statSync(path.join(logsDir, b)).mtime - fs.statSync(path.join(logsDir, a)).mtime)
    const latest = files[0]
    const fullPath = path.join(logsDir, latest)
    const content = fs.readFileSync(fullPath, 'utf-8')
    return { fileName: latest, updatedAt: fs.statSync(fullPath).mtime.toISOString(), hasErrorKeyword: ERROR_KWS.some(kw => content.includes(kw)) }
  } catch { return null }
}

function _readModel() {
  try {
    const p = path.join(PROJECT_ROOT, 'project.json')
    if (fs.existsSync(p)) {
      const d = JSON.parse(fs.readFileSync(p, 'utf-8'))
      return d.executor_model || d.planner_model_fast || 'opencode/deepseek-v4-flash-free'
    }
  } catch {}
  return 'opencode/deepseek-v4-flash-free'
}

function getPreflight() {
  const checks = []
  const blockingIssues = []
  const warnings = []
  const suggestions = []

  const lockPath = path.join(PROJECT_ROOT, 'worker.lock')
  const lockExists = fs.existsSync(lockPath)
  const runningCount = _countMd(path.join(PROJECT_ROOT, 'running'))
  const inboxCount = _countMd(path.join(PROJECT_ROOT, 'inbox'))
  const pendingCount = _countMd(path.join(PROJECT_ROOT, 'pending'))
  const failedCount = _countMd(path.join(PROJECT_ROOT, 'failed'))
  const doneCount = _countMd(path.join(PROJECT_ROOT, 'done'))

  // 1. lock check
  if (!lockExists) {
    checks.push({ key: 'lock', name: 'worker.lock 检查', status: '通过', message: '未发现 worker.lock 残留' })
  } else if (lockExists && runningCount > 0) {
    checks.push({ key: 'lock', name: 'worker.lock 检查', status: '警告', message: 'worker.lock 存在且 running 有任务，可能正在运行' })
    warnings.push('worker.lock 存在，可能 worker 仍在运行')
  } else {
    checks.push({ key: 'lock', name: 'worker.lock 检查', status: '失败', message: 'worker.lock 存在但 running 为空，疑似残留 lock' })
    blockingIssues.push('worker.lock 残留，需要手动清除')
  }

  // 2. running check
  if (runningCount === 0) {
    checks.push({ key: 'running', name: 'running 检查', status: '通过', message: 'running 目录为空' })
  } else {
    checks.push({ key: 'running', name: 'running 检查', status: '失败', message: `running 目录有 ${runningCount} 个任务` })
    blockingIssues.push(`正在执行 ${runningCount} 个任务，不能启动新 worker`)
  }

  // 3. inbox check
  if (inboxCount === 0) {
    checks.push({ key: 'inbox', name: 'inbox 检查', status: '警告', message: '没有待执行任务' })
    warnings.push('没有待执行任务，启动 worker 可能空闲')
  } else if (inboxCount <= 5) {
    checks.push({ key: 'inbox', name: 'inbox 检查', status: '通过', message: `${inboxCount} 个待执行任务` })
  } else if (inboxCount <= 10) {
    checks.push({ key: 'inbox', name: 'inbox 检查', status: '通过', message: `${inboxCount} 个待执行任务` })
    suggestions.push(`待执行队列 ${inboxCount} 个任务，建议分批执行`)
  } else {
    checks.push({ key: 'inbox', name: 'inbox 检查', status: '警告', message: `待执行队列超过 10 个（${inboxCount}）` })
    warnings.push(`待执行队列超过 10 个（${inboxCount}），建议分批执行`)
  }

  // 4. pending check
  if (pendingCount === 0) {
    checks.push({ key: 'pending', name: 'pending 检查', status: '通过', message: '没有待确认任务' })
  } else {
    checks.push({ key: 'pending', name: 'pending 检查', status: '警告', message: `${pendingCount} 个待确认任务未处理` })
    warnings.push(`${pendingCount} 个待确认任务未处理，建议先审核`)
    if (pendingCount > 5) {
      blockingIssues.push(`待确认任务超过 5 个（${pendingCount}），建议先审核再启动`)
    }
  }

  // 5. failed check
  if (failedCount === 0) {
    checks.push({ key: 'failed', name: 'failed 检查', status: '通过', message: '没有失败任务' })
  } else if (failedCount <= 5) {
    checks.push({ key: 'failed', name: 'failed 检查', status: '警告', message: `${failedCount} 个失败任务` })
    warnings.push(`${failedCount} 个失败任务，建议先复盘`)
  } else {
    checks.push({ key: 'failed', name: 'failed 检查', status: '失败', message: `失败任务超过 5 个（${failedCount}）` })
    blockingIssues.push(`失败任务堆积（${failedCount} 个），建议先处理`)
  }

  // 6. latest log check
  const latestLog = _latestLogInfo()
  if (latestLog) {
    if (latestLog.hasErrorKeyword) {
      checks.push({ key: 'log', name: '最新日志检查', status: '警告', message: `「${latestLog.fileName}」包含错误关键词` })
      warnings.push(`最新日志「${latestLog.fileName}」包含错误关键词`)
      if (failedCount > 3) {
        blockingIssues.push('最新日志有错误关键词且失败任务较多')
      }
    } else {
      checks.push({ key: 'log', name: '最新日志检查', status: '通过', message: '最新日志无错误关键词' })
    }
  } else {
    checks.push({ key: 'log', name: '最新日志检查', status: '警告', message: '无日志文件' })
  }

  // 7. model check
  const model = _readModel()
  checks.push({ key: 'model', name: '模型配置检查', status: '通过', message: `当前模型：${model}` })

  // 8. directory structure check
  const missingDirs = REQUIRED_DIRS.filter(d => !fs.existsSync(path.join(PROJECT_ROOT, d)))
  if (missingDirs.length === 0) {
    checks.push({ key: 'dirs', name: '队列目录检查', status: '通过', message: '所有队列目录存在' })
  } else {
    checks.push({ key: 'dirs', name: '队列目录检查', status: '失败', message: `缺失目录：${missingDirs.join('、')}` })
    blockingIssues.push(`缺失关键目录：${missingDirs.join('、')}`)
  }

  // Risk level
  let riskLevel = '低'
  let summary = '可以启动 worker'
  if (blockingIssues.length > 0) {
    riskLevel = '禁止'
    summary = '禁止启动 worker'
  } else if (pendingCount > 5 || inboxCount > 10 || failedCount > 3 || (latestLog && latestLog.hasErrorKeyword && failedCount > 0)) {
    riskLevel = '高'
    summary = '有较高风险，建议先处理发现问题再启动'
  } else if (failedCount > 0 || pendingCount > 0 || inboxCount === 0) {
    riskLevel = '中'
    summary = '建议先处理警告项再启动'
  }

  const canStart = riskLevel !== '禁止'

  if (suggestions.length > 0 || warnings.length > 0) {
    suggestions.push('启动 worker 前请先处理上述警告')
  }

  return {
    canStart,
    riskLevel,
    summary,
    checks,
    blockingIssues,
    warnings,
    suggestions,
    counts: { pending: pendingCount, inbox: inboxCount, running: runningCount, failed: failedCount, done: doneCount },
    latestLog,
    model,
    checkedAt: new Date().toISOString(),
  }
}

module.exports = { getPreflight }
