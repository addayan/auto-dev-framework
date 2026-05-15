const fs = require('fs')
const path = require('path')

const PROJECT_ROOT = 'C:/rpg/auto/projects/shengong'
const PENDING_DIR = path.join(PROJECT_ROOT, 'pending')
const INBOX_DIR = path.join(PROJECT_ROOT, 'inbox')
const AUDIT_DIR = path.join(PROJECT_ROOT, 'logs', 'audit')

function _safeFileName(text) {
  const title = text.split('\n')[0].replace(/^#\s*[任务：:]*\s*/, '').trim().replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'untitled'
  const now = new Date()
  const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
  return { title, ts }
}

function _ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function _writeAudit(action, detail) {
  try {
    _ensureDir(AUDIT_DIR)
    const now = new Date()
    const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
    const line = `[${ts}] action=${action} detail=${detail}\n`
    fs.appendFileSync(path.join(AUDIT_DIR, `audit_${ts.slice(0,8)}.log`), line, 'utf-8')
  } catch { /* audit failure is non-blocking */ }
}

function importPending(markdown, source = 'gpt') {
  if (!markdown || !markdown.trim()) throw new Error('内容不能为空')
  _ensureDir(PENDING_DIR)
  const { title, ts } = _safeFileName(markdown)
  const fileName = `PENDING_${ts}_${title}.md`
  const filePath = path.join(PENDING_DIR, fileName)
  fs.writeFileSync(filePath, markdown, 'utf-8')
  _writeAudit('import-pending', `file=${fileName} source=${source}`)
  return { success: true, path: filePath, fileName }
}

function confirmPending(filePath) {
  const normalized = path.normalize(filePath)
  if (normalized.includes('..') || normalized.includes('~')) throw new Error('路径包含非法字符（.. 或 ~）')
  const resolved = path.resolve(normalized)
  if (!resolved.startsWith(PENDING_DIR + path.sep) && resolved !== PENDING_DIR) throw new Error('路径超出允许范围（仅限 pending 目录）')
  if (!fs.existsSync(resolved)) throw new Error('文件不存在：' + resolved)
  const content = fs.readFileSync(resolved, 'utf-8')
  const validation = validateTask(content)
  if (!validation.valid) {
    throw new Error('安全检查未通过，禁止进入待执行队列：' + (validation.errors[0] || '未知错误'))
  }
  _ensureDir(INBOX_DIR)
  const { title, ts } = _safeFileName(content)
  const fileName = `TASK_${ts}_${title}.md`
  const inboxPath = path.join(INBOX_DIR, fileName)
  fs.writeFileSync(inboxPath, content, 'utf-8')
  const srcName = path.basename(resolved)
  _writeAudit('confirm-pending', `src=${srcName} dest=${fileName}`)
  return { success: true, inboxPath, fileName, validation }
}

const API_KEY_PATTERNS = ['API Key', '密钥', 'token', 'secret', '凭据', '密码']
const DANGER_PATTERNS = [
  '删除所有', '清空目录', '批量重命名', '覆盖整个项目',
  '修改 project.godot', '修改 C:/rpg/auto/scripts', '修改 worker.ps1',
]

function validateTask(markdown) {
  if (!markdown || !markdown.trim()) {
    return { valid: false, level: '未知', warnings: ['内容为空'], errors: ['Markdown 内容不能为空'], suggestions: ['请粘贴完整的任务 Markdown'] }
  }
  const errors = []
  const warnings = []
  const suggestions = []

  // Check required sections
  const sections = {
    '任务标题': /^#\s/m,
    '目标': /##\s*2\.?\s*目标/m,
    '允许修改': /允许修改/m,
    '禁止修改': /禁止修改/m,
    '验收标准': /验收标准/m,
    '安全规则': /安全规则/m,
    '输出要求': /输出要求/m,
  }
  for (const [name, re] of Object.entries(sections)) {
    if (!re.test(markdown)) warnings.push(`缺少「${name}」部分`)
  }

  // Safety checks
  if (!/project\.godot/.test(markdown)) warnings.push('禁止修改中未包含 project.godot')
  if (!/不允许删除文件/.test(markdown)) warnings.push('安全规则中未包含「不允许删除文件」')
  if (!/不允许移动文件/.test(markdown)) warnings.push('安全规则中未包含「不允许移动文件」')
  const hasApiKeyGuard = API_KEY_PATTERNS.some(p => markdown.includes(p))
  if (!hasApiKeyGuard) warnings.push('禁止修改中未包含「写入 API Key / 密钥 / token / secret」')
  if (!/C:\/rpg\/auto/.test(markdown)) warnings.push('未禁止修改 C:/rpg/auto 自动系统本体')

  for (const pattern of DANGER_PATTERNS) {
    if (markdown.includes(pattern)) errors.push(`包含危险内容：「${pattern}」`)
  }
  const forbidSection = (markdown.split(/##\s*\d*\.?\s*禁止修改/)[1] || '').split(/##\s*\d*\.?\s*/)[0]
  for (const pattern of API_KEY_PATTERNS) {
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(写入|保存|设置|使用|配置).{0,10}${escaped}`, 'i')
    const match = markdown.match(regex)
    if (match && !forbidSection.includes(match[0])) {
      errors.push(`包含危险内容：涉及「${pattern}」的写入操作`)
    }
  }

  // Detect level
  let level = '未知'
  if (/级别[：:]\s*只读/.test(markdown)) level = '只读'
  else if (/级别[：:]\s*小改/.test(markdown)) level = '小改'
  else if (/级别[：:]\s*中改/.test(markdown)) level = '中改'
  else if (/级别[：:]\s*大改/.test(markdown)) level = '大改'
  else if (/级别[：:]\s*危险/.test(markdown)) level = '危险'

  const checks = [
    { name: '禁止修改含 project.godot', pass: /project\.godot/.test(markdown) },
    { name: '禁止删除文件', pass: /不允许删除文件/.test(markdown) },
    { name: '禁止移动文件', pass: /不允许移动文件/.test(markdown) },
    { name: '禁止写入 API Key/密钥/token', pass: API_KEY_PATTERNS.some(p => markdown.includes(p)) },
    { name: '禁止修改 C:/rpg/auto', pass: /C:\/rpg\/auto/.test(markdown) || /C:\\rpg\\auto/.test(markdown) },
    { name: '禁止修改 worker.ps1', pass: /worker\.ps1/.test(markdown) },
    { name: '包含验收标准', pass: /验收标准/.test(markdown) },
    { name: '包含输出要求', pass: /输出要求/.test(markdown) },
  ]

  const valid = errors.length === 0
  if (level === '大改' || level === '危险') warnings.push(`任务级别为「${level}」，确认进入队列前请谨慎检查`)
  if (!valid) suggestions.push('修复错误后重新检查')

  return { valid, level, errors, warnings, suggestions, checks }
}

module.exports = { importPending, confirmPending, validateTask, PENDING_DIR }
