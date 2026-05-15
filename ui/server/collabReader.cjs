const fs = require('fs')
const path = require('path')

const DIRS = [
  'C:/rpg/auto/123',
  'C:/rpg/auto_collab',
]
const SUBDIRS = ['reports', 'tasks', 'reviews']

function getReports() {
  const result = []
  for (const base of DIRS) {
    for (const sub of SUBDIRS) {
      const dirPath = path.join(base, sub)
      try {
        if (!fs.existsSync(dirPath)) continue
        const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'))
        for (const file of files) {
          const fullPath = path.join(dirPath, file)
          const stat = fs.statSync(fullPath)
          const content = fs.readFileSync(fullPath, 'utf-8')
          const firstLine = content.split('\n')[0] || ''
          const preview = content.split('\n').slice(0, 10).join('\n').slice(0, 300)
          let type = '报告'
          if (sub === 'tasks') type = '任务建议'
          else if (sub === 'reviews') type = '复盘'
          else if (firstLine.includes('Task') || firstLine.includes('任务')) type = '任务建议'
          result.push({
            fileName: file,
            type,
            path: fullPath,
            dir: `${path.basename(base)}/${sub}`,
            updatedAt: stat.mtime.toISOString(),
            preview,
            markdown: content,
            size: stat.size,
          })
        }
      } catch { /* ignore */ }
    }
  }
  result.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
  return result
}

module.exports = { getReports }
