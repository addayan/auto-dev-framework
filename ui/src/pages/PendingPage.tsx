import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPendingTasks, validateTaskMarkdown, importPendingTask, confirmPendingTask, batchConfirmPending, type TaskData, type ValidationResult } from '../api'
import { usePageTitle } from '../hooks/usePageTitle'
import EmptyState from '../components/EmptyState'

interface PendingTask extends TaskData {
  validation?: ValidationResult
}

function _getTaskType(task: PendingTask): { label: string; color: string }[] {
  const labels: { label: string; color: string }[] = []
  if (task.fileName.startsWith('BATCHTASK_')) labels.push({ label: '批次任务', color: '#8b5cf6' })
  if (task.markdown?.includes('阶段检查任务')) labels.push({ label: '阶段检查', color: '#3b82f6' })
  if (task.markdown?.includes('最终总结任务')) labels.push({ label: '最终总结', color: '#22c55e' })
  if (task.markdown?.includes('批次名称')) labels.push({ label: '来自批次', color: '#6366f1' })
  if (labels.length === 0) labels.push({ label: '普通任务', color: '#6b7280' })
  return labels
}

export default function PendingPage() {
  usePageTitle('待确认')
  const [pending, setPending] = useState<PendingTask[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [markdown, setMarkdown] = useState('')
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [selectedTask, setSelectedTask] = useState<PendingTask | null>(null)
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())
  const [batchConfirming, setBatchConfirming] = useState(false)
  const [batchResult, setBatchResult] = useState<{ path: string; success: boolean; fileName?: string; error?: string }[] | null>(null)
  const [searchPending, setSearchPending] = useState('')
  const [pendingFilter, setPendingFilter] = useState('全部')
  const [importFormat, setImportFormat] = useState<string | null>(null)
  const navigate = useNavigate()

  const detectImportFormat = (text: string) => {
    const t = text.trim()
    if (!t) { setImportFormat(null); return }
    if (t.startsWith('{') || t.startsWith('[')) { setImportFormat('json'); return }
    if (/^#\s*任务[：:]/.test(t) || /^#\s*Task[：:]/.test(t)) { setImportFormat('md-task'); return }
    if (t.startsWith('#')) { setImportFormat('md-generic'); return }
    if (/^[-*\d]/.test(t)) { setImportFormat('plain'); return }
    setImportFormat('plain')
  }

  const importFormatMap: Record<string, { label: string; color: string; bg: string; icon: string }> = {
    'json': { label: 'JSON 格式', color: '#22c55e', bg: '#052e16', icon: '📦' },
    'md-task': { label: '标准任务', color: '#3b82f6', bg: '#0f172a', icon: '✅' },
    'md-generic': { label: 'Markdown 文档', color: '#eab308', bg: '#1e293b', icon: '📄' },
    'plain': { label: '纯文本/列表', color: '#f97316', bg: '#1e293b', icon: '📝' },
  }

  const importInfo = importFormat ? importFormatMap[importFormat] || importFormatMap['plain'] : null
  const importFormatLabel = importInfo?.label || ''
  const importFormatColor = importInfo?.color || '#94a3b8'
  const importFormatBg = importInfo?.bg || '#1e293b'
  const importFormatIcon = importInfo?.icon || '📄'

  const loadPending = () => {
    setLoading(true)
    getPendingTasks()
      .then((data: any) => { setPending(data as PendingTask[]); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }

  useEffect(() => { loadPending() }, [])

  const handleCheck = async () => {
    if (!markdown.trim()) { setValidation({ valid: false, level: '未知', errors: ['内容为空'], warnings: [], suggestions: ['请粘贴 Markdown 内容'], checks: [] }); return }
    try {
      const result = await validateTaskMarkdown(markdown)
      setValidation(result)
    } catch (e: any) { setValidation({ valid: false, level: '未知', errors: [e.message], warnings: [], suggestions: [], checks: [] }) }
  }

  const handleSave = async () => {
    if (!markdown.trim()) return
    setImporting(true)
    setMessage({ type: '', text: '' })
    try {
      const result = await importPendingTask(markdown)
      if (result.validation) setValidation(result.validation)
      setMessage({ type: 'success', text: '✅ 已保存到待确认：' + result.fileName })
      setMarkdown('')
      loadPending()
    } catch (e: any) { setMessage({ type: 'error', text: '❌ 保存失败：' + e.message }) }
    setImporting(false)
  }

  const handleRecheck = async (task: PendingTask) => {
    setMessage({ type: '', text: '' })
    try {
      const result = await validateTaskMarkdown(task.markdown)
      setValidation(result)
      setSelectedTask({ ...task, validation: result })
      setMessage({ type: '', text: '✅ 重新检查完成' })
    } catch (e: any) { setMessage({ type: 'error', text: '❌ 检查失败：' + e.message }) }
  }

  const handleConfirm = async (task: PendingTask) => {
    const v = task.validation
    if (!v || !v.valid) {
      setMessage({ type: 'error', text: '❌ 安全检查未通过，不能进入待执行队列。请先检查并修复错误。' })
      return
    }
    if (v.level === '大改' || v.level === '危险') {
      if (!window.confirm(`该任务级别为「${v.level}」，请确认你真的要放入待执行队列？`)) return
    }
    setConfirmingId(task.path)
    setMessage({ type: '', text: '' })
    try {
      const result = await confirmPendingTask(task.path)
      setMessage({ type: 'success', text: '✅ 已进入待执行队列：' + result.fileName })
      loadPending()
      setSelectedTask(null)
    } catch (e: any) { setMessage({ type: 'error', text: '❌ 确认失败：' + e.message }) }
    setConfirmingId(null)
  }

  const toggleSelect = (path: string) => {
    const next = new Set(selectedPaths)
    if (next.has(path)) { next.delete(path) } else { next.add(path) }
    setSelectedPaths(next)
  }

  const allFiltered = (() => {
    let filtered = pending
    if (searchPending.trim()) {
      const q = searchPending.toLowerCase()
      filtered = filtered.filter(t => t.title.toLowerCase().includes(q) || t.fileName.toLowerCase().includes(q))
    }
    if (pendingFilter === '通过') filtered = filtered.filter(t => t.validation?.valid && t.validation?.warnings.length === 0)
    else if (pendingFilter === '有警告') filtered = filtered.filter(t => t.validation?.valid && (t.validation?.warnings.length || 0) > 0)
    else if (pendingFilter === '不通过') filtered = filtered.filter(t => !t.validation?.valid)
    else if (pendingFilter === '大改/危险') filtered = filtered.filter(t => t.validation?.level === '大改' || t.validation?.level === '危险')
    return filtered
  })()

  const allVisibleSelected = allFiltered.length > 0 && allFiltered.every(t => selectedPaths.has(t.path))

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedPaths(new Set())
    } else {
      setSelectedPaths(new Set(allFiltered.map(t => t.path)))
    }
  }

  const invertSelection = () => {
    const allPaths = new Set(allFiltered.map(t => t.path))
    setSelectedPaths(new Set([...allPaths].filter(p => !selectedPaths.has(p))))
  }

  const handleBatchConfirm = async () => {
    if (selectedPaths.size === 0) return
    setBatchConfirming(true); setBatchResult(null); setMessage({ type: '', text: '' })
    try {
      const result = await batchConfirmPending(Array.from(selectedPaths))
      setBatchResult(result.results)
      setMessage({ type: 'success', text: `✅ ${result.successCount}/${result.total} 个任务已进入待执行队列${result.failCount > 0 ? `，${result.failCount} 个失败` : ''}` })
      setSelectedPaths(new Set())
      loadPending()
    } catch (e: any) { setMessage({ type: 'error', text: '❌ 批量确认失败：' + e.message }) }
    setBatchConfirming(false)
  }

  const statText = (v: ValidationResult | null | undefined) => {
    if (!v) return { icon: '○', text: '未检查', color: '#64748b' }
    if (v.errors.length > 0) return { icon: '❌', text: '不通过', color: '#ef4444' }
    if (v.warnings.length > 0) return { icon: '⚠', text: '有警告', color: '#eab308' }
    return { icon: '✅', text: '通过', color: '#22c55e' }
  }

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>待确认 — 导入 GPT 任务</h2>
      <p style={{ color: '#64748b', fontSize: 13, marginBottom: 12 }}>待确认不是待执行，确认后才进入 inbox。</p>

      {/* Import area */}
      <div style={{ background: '#1e293b', borderRadius: 8, padding: 16, marginBottom: 16 }}>
        <textarea value={markdown} onChange={e => { setMarkdown(e.target.value); detectImportFormat(e.target.value) }}
          placeholder="把 GPT 生成的标准任务 Markdown 粘贴到这里，也支持纯文本或 JSON" rows={8}
          style={{ width: '100%', padding: 12, borderRadius: 4, border: '1px solid #334155', background: '#0f172a', color: '#cbd5e1', fontSize: 13, fontFamily: 'monospace', resize: 'vertical' }}
        />
        {importFormat && (
          <div style={{ marginTop: 8, fontSize: 12, color: importFormatColor, padding: '4px 8px', background: importFormatBg, borderRadius: 4, display: 'inline-block' }}>
            {importFormatIcon} 检测为：{importFormatLabel}
            {importFormat === 'plain' && <span style={{ color: '#64748b', marginLeft: 4 }}>（将自动生成任务模板）</span>}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button onClick={handleCheck} disabled={!markdown.trim()} style={btnStyle('#3b82f6')}>🔍 检查任务</button>
          <button onClick={handleSave} disabled={importing || !markdown.trim()} style={btnStyle('#22c55e')}>💾 保存到待确认</button>
        </div>
      </div>

      {/* Quick import check result */}
      {validation && !selectedTask && <ValidationPanel validation={validation} />}

      {message.text && (
        <div style={{ padding: 10, borderRadius: 4, marginBottom: 12, background: '#1e293b', color: '#cbd5e1', fontSize: 13 }}>
          {message.text}
        </div>
      )}

      {/* Pending list + detail */}
      <input value={searchPending} onChange={e => setSearchPending(e.target.value)}
        placeholder="搜索待确认任务……"
        style={{ width: '100%', padding: '8px 12px', borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', fontSize: 13, marginBottom: 8, outline: 'none' }}
      />
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        {['全部', '通过', '有警告', '不通过', '大改/危险'].map(f => (
          <button key={f} onClick={() => setPendingFilter(f)} style={{
            padding: '3px 10px', borderRadius: 4, border: '1px solid #475569',
            background: pendingFilter === f ? '#3b82f6' : 'transparent',
            color: pendingFilter === f ? '#fff' : '#cbd5e1', cursor: 'pointer', fontSize: 12,
          }}>{f}</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 12, color: '#94a3b8' }}>
          <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll}
            style={{ accentColor: '#3b82f6' }} />
          全选
        </label>
        <button onClick={invertSelection} style={{ fontSize: 12, color: '#94a3b8', cursor: 'pointer', background: 'none', border: 'none', padding: 0, textDecoration: 'underline' }}>反选</button>
        <h3 style={{ color: '#cbd5e1', fontSize: 14 }}>待确认任务列表（共 {pending.length} 个）</h3>
        <div style={{ flex: 1 }} />
        {selectedPaths.size > 0 && (
          <span style={{ fontSize: 12, color: '#94a3b8' }}>已选 {selectedPaths.size} 个</span>
        )}
        <button onClick={handleBatchConfirm} disabled={batchConfirming || selectedPaths.size === 0}
          style={{ padding: '4px 10px', borderRadius: 4, border: '1px solid #22c55e', background: batchConfirming || selectedPaths.size === 0 ? 'transparent' : '#22c55e', color: '#fff', cursor: selectedPaths.size === 0 ? 'not-allowed' : 'pointer', fontSize: 12, opacity: selectedPaths.size === 0 ? 0.4 : 1 }}>
          {batchConfirming ? '确认中...' : `✅ 批量确认到队列（${selectedPaths.size}）`}
        </button>
      </div>
      {batchResult && (
        <div style={{ padding: 8, borderRadius: 4, background: '#1e293b', marginBottom: 8, fontSize: 12 }}>
          <div style={{ color: '#22c55e', marginBottom: 4 }}>✅ 成功：{batchResult.filter(r => r.success).length}</div>
          {batchResult.filter(r => !r.success).map((r, i) => <div key={i} style={{ color: '#ef4444' }}>❌ {r.path.split('/').pop()}: {r.error}</div>)}
        </div>
      )}
      {loading && <div style={{ color: '#94a3b8' }}>正在读取数据...</div>}
      {error && <div style={{ color: '#ef4444' }}>{error}</div>}

      {!loading && pending.length === 0 && <EmptyState icon="⏳" title="暂无待确认任务" description="通过上方导入区域或批次计划创建新任务" />}

      {(() => {
        let filtered = pending
        if (searchPending.trim()) {
          const q = searchPending.toLowerCase()
          filtered = filtered.filter(t => t.title.toLowerCase().includes(q) || t.fileName.toLowerCase().includes(q))
        }
        if (pendingFilter === '通过') filtered = filtered.filter(t => t.validation?.valid && t.validation?.warnings.length === 0)
        else if (pendingFilter === '有警告') filtered = filtered.filter(t => t.validation?.valid && (t.validation?.warnings.length || 0) > 0)
        else if (pendingFilter === '不通过') filtered = filtered.filter(t => !t.validation?.valid)
        else if (pendingFilter === '大改/危险') filtered = filtered.filter(t => t.validation?.level === '大改' || t.validation?.level === '危险')
        return filtered
      })().map((t, i) => {
        const st = statText(t.validation)
        const isSelected = selectedTask?.path === t.path
        const isChecked = selectedPaths.has(t.path)
        return (
          <div key={i} style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <input type="checkbox" checked={isChecked} onChange={() => toggleSelect(t.path)}
                style={{ marginTop: 14, accentColor: '#3b82f6', flexShrink: 0 }} />
              <div style={{ flex: 1, padding: 12, borderRadius: 8, background: '#1e293b', border: isSelected ? '2px solid #3b82f6' : '1px solid #334155', cursor: 'pointer' }}
              onClick={() => setSelectedTask(isSelected ? null : t)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontWeight: 600, color: '#f1f5f9' }}>
                  {t.title}
                </span>
                <span style={{ color: st.color, fontSize: 12, fontWeight: 600 }}>{st.icon} {st.text}</span>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>
                {t.fileName} | 级别：{t.level} | 优先级：{t.priority} | 更新：{new Date(t.updatedAt).toLocaleString('zh-CN')}
              </div>
              <div style={{ display: 'flex', gap: 4, marginBottom: 4, flexWrap: 'wrap' }}>
                {_getTaskType(t).map((l, i) => (
                  <span key={i} style={{ padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 600, color: '#fff', background: l.color }}>{l.label}</span>
                ))}
              </div>
            </div>

            {/* Selected detail panel */}
            {isSelected && (
              <div style={{ padding: 12, borderRadius: 8, background: '#0f172a', border: '1px solid #334155', marginTop: 4 }}>
                {t.validation && <ValidationPanel validation={t.validation} />}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12, fontSize: 12, color: '#94a3b8' }}>
                  <div><span style={{ color: '#64748b' }}>文件名：</span>{t.fileName}</div>
                  <div><span style={{ color: '#64748b' }}>级别：</span>{t.level}</div>
                  <div><span style={{ color: '#64748b' }}>优先级：</span>{t.priority}</div>
                  <div><span style={{ color: '#64748b' }}>负责人：</span>{t.owner}</div>
                  <div><span style={{ color: '#64748b' }}>更新时间：</span>{new Date(t.updatedAt).toLocaleString('zh-CN')}</div>
                </div>

                <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#020617', padding: 8, borderRadius: 4, maxHeight: 300, overflow: 'auto', marginBottom: 12 }}>
                  {t.markdown.slice(0, 2000)}{t.markdown.length > 2000 ? '\n...（内容过长已截断）' : ''}
                </pre>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button onClick={(e) => { e.stopPropagation(); handleRecheck(t) }} style={btnStyle('#3b82f6')}>🔄 重新检查</button>
                  <button onClick={(e) => { e.stopPropagation(); handleConfirm(t) }}
                    disabled={confirmingId === t.path || !t.validation?.valid}
                    style={{ ...btnStyle('#22c55e'), opacity: !t.validation?.valid ? 0.5 : 1 }}>
                    {confirmingId === t.path ? '处理中...' : '✅ 确认进入队列'}
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); navigate('/tasks/' + encodeURIComponent(t.path)) }} style={btnStyle('#475569')}>查看完整详情</button>
                </div>
                {!t.validation?.valid && (
                  <div style={{ color: '#ef4444', fontSize: 12, marginTop: 8 }}>⚠ 安全检查未通过，不能进入待执行队列</div>
                )}
                {(t.validation?.level === '大改' || t.validation?.level === '危险') && t.validation?.valid && (
                  <div style={{ color: '#eab308', fontSize: 12, marginTop: 8 }}>⚠ 该任务级别较高（{t.validation.level}），确认时将二次确认</div>
                )}
              </div>
            )}
            </div> {/* flex container */}
          </div>
        )
      })}
    </div>
  )
}

function ValidationPanel({ validation }: { validation: ValidationResult }) {
  const sc = statusColor(validation)
  return (
    <div style={{ padding: 12, borderRadius: 8, marginBottom: 12, border: `1px solid ${sc}`, background: '#1e293b' }}>
      <div style={{ fontWeight: 600, color: sc, marginBottom: 8, fontSize: 14 }}>
        {validation.errors.length > 0 ? '❌' : validation.warnings.length > 0 ? '⚠' : '✅'} 安全检查结果（级别：{validation.level}）
      </div>
      {validation.errors.length > 0 && (
        <div style={{ marginBottom: 6 }}>{validation.errors.map((e, i) => <div key={i} style={{ color: '#ef4444', fontSize: 12 }}>❌ {e}</div>)}</div>
      )}
      {validation.warnings.length > 0 && (
        <div style={{ marginBottom: 6 }}>{validation.warnings.map((w, i) => <div key={i} style={{ color: '#eab308', fontSize: 12 }}>⚠ {w}</div>)}</div>
      )}
      {validation.suggestions.length > 0 && (
        <div style={{ marginBottom: 6 }}>{validation.suggestions.map((s, i) => <div key={i} style={{ color: '#3b82f6', fontSize: 12 }}>💡 {s}</div>)}</div>
      )}
      {validation.checks && validation.checks.length > 0 && (
        <div style={{ marginTop: 8, borderTop: '1px solid #334155', paddingTop: 8 }}>
          <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4 }}>安全项检查：</div>
          {validation.checks.map((c, i) => (
            <div key={i} style={{ fontSize: 12, color: c.pass ? '#22c55e' : '#ef4444', marginTop: 2 }}>
              {c.pass ? '✅' : '❌'} {c.name}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function statusColor(v: ValidationResult): string {
  if (v.errors.length > 0) return '#ef4444'
  if (v.warnings.length > 0) return '#eab308'
  return '#22c55e'
}

const btnStyle = (color: string): React.CSSProperties => ({
  padding: '5px 12px', borderRadius: 4, border: `1px solid ${color}`,
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12,
})
