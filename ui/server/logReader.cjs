const fs = require('fs')
const path = require('path')

const LOGS_DIR = 'C:/rpg/auto/projects/shengong/logs'

function getLogs(limit = 20) {
  try {
    if (!fs.existsSync(LOGS_DIR)) return []
    let files = fs.readdirSync(LOGS_DIR).filter(f => f.endsWith('.log'))
    const result = files.slice(0, limit).map(f => {
      const fullPath = path.join(LOGS_DIR, f)
      const stat = fs.statSync(fullPath)
      const content = fs.readFileSync(fullPath, 'utf-8')
      const lines = content.split('\n').filter(l => l.trim())
      const preview = lines.slice(-30).join('\n')
      return {
        fileName: f,
        path: fullPath,
        updatedAt: stat.mtime.toISOString(),
        size: stat.size,
        preview,
      }
    })
    result.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    return result
  } catch (e) {
    return []
  }
}

function getLogByPath(encodedPath) {
  const decoded = decodeURIComponent(encodedPath)
  const normalized = path.normalize(decoded)
  if (normalized.includes('..') || normalized.includes('~')) {
    throw new Error('路径包含非法字符（.. 或 ~）')
  }
  const resolved = path.resolve(normalized)
  if (!resolved.startsWith(LOGS_DIR + path.sep) && resolved !== LOGS_DIR) {
    throw new Error('路径超出允许范围')
  }
  if (!fs.existsSync(resolved)) {
    throw new Error('日志文件不存在')
  }
  const content = fs.readFileSync(resolved, 'utf-8')
  return { content, path: resolved }
}

module.exports = { getLogs, getLogByPath, LOGS_DIR }
