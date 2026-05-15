import { useEffect, useMemo, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import TaskCard from '../components/TaskCard'
import { getTasks, getPendingTasks, importPendingTask, type TaskData } from '../api'
import EmptyState from '../components/EmptyState'

const statusOptions = ['待确认', '待执行', '执行中', '已完成', '失败', '候选任务']
const levelFilters = ['全部级别', '只读', '小改', '中改', '大改', '危险', '未知']
const priorityFilters = ['全部优先级', 'P0', 'P1', 'P2', '高', '中', '低', '未知']
const sortOptions = ['最近更新优先', '最早更新优先', '状态优先', '失败优先']
const LS_KEY = 'tasksPageFilters'

function _taskLabels(t: TaskData): { label: string; color: string }[] {
  const labels: { label: string; color: string }[] = []
  if (t.fileName.startsWith('BATCHTASK_')) labels.push({ label: '批次任务', color: '#8b5cf6' })
  if (t.markdown?.includes('阶段检查任务')) labels.push({ label: '阶段检查', color: '#3b82f6' })
  if (t.markdown?.includes('最终总结任务')) labels.push({ label: '最终总结', color: '#22c55e' })
  return labels
}

function loadSavedFilters() {
  try {
    const saved = localStorage.getItem(LS_KEY)
    if (saved) return JSON.parse(saved)
  } catch { /* ignore */ }
  return {}
}

export default function TasksPage() {
  usePageTitle('任务列表')
  const [tasks, setTasks] = useState<TaskData[]>([])
  const [pending, setPending] = useState<TaskData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string[]>(loadSavedFilters().statusFilter || [])
  const [levelFilter, setLevelFilter] = useState(loadSavedFilters().levelFilter || '全部级别')
  const [priorityFilter, setPriorityFilter] = useState(loadSavedFilters().priorityFilter || '全部优先级')
  const [sortBy, setSortBy] = useState(loadSavedFilters().sortBy || '最近更新优先')
  const [startDate, setStartDate] = useState(loadSavedFilters().startDate || '')
  const [endDate, setEndDate] = useState(loadSavedFilters().endDate || '')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [retryingPaths, setRetryingPaths] = useState<Set<string>>(new Set())
  const [retryMsg, setRetryMsg] = useState('')
  const navigate = useNavigate()

  const saveFilters = useCallback(() => {
    const filters = { statusFilter, levelFilter, priorityFilter, sortBy, startDate, endDate }
    localStorage.setItem(LS_KEY, JSON.stringify(filters))
  }, [statusFilter, levelFilter, priorityFilter, sortBy, startDate, endDate])

  useEffect(() => { saveFilters() }, [saveFilters])

  useEffect(() => {
    Promise.all([getTasks(), getPendingTasks()])
      .then(([allTasks, pendingTasks]) => {
        setTasks(allTasks)
        setPending(pendingTasks)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const all = useMemo(() => [...pending.map(t => ({ ...t, status: '待确认' })), ...tasks], [tasks, pending])

  const filtered = useMemo(() => {
    let result = all

    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(t =>
        t.title.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        (t.summary || '').toLowerCase().includes(q) ||
        (t.markdown || '').toLowerCase().includes(q)
      )
    }

    if (statusFilter.length > 0) result = result.filter(t => statusFilter.includes(t.status))
    if (levelFilter !== '全部级别') result = result.filter(t => t.level === levelFilter)
    if (priorityFilter !== '全部优先级') result = result.filter(t => t.priority === priorityFilter)

    if (startDate) {
      const s = new Date(startDate).getTime()
      if (!isNaN(s)) result = result.filter(t => new Date(t.updatedAt).getTime() >= s)
    }
    if (endDate) {
      const e = new Date(endDate).getTime() + 86400000
      if (!isNaN(e)) result = result.filter(t => new Date(t.updatedAt).getTime() < e)
    }

    result.sort((a, b) => {
      const aTime = new Date(a.updatedAt).getTime()
      const bTime = new Date(b.updatedAt).getTime()
      switch (sortBy) {
        case '最早更新优先': return aTime - bTime
        case '状态优先': return a.status.localeCompare(b.status)
        case '失败优先': return a.status === '失败' ? -1 : b.status === '失败' ? 1 : bTime - aTime
        default: return bTime - aTime
      }
    })

    return result
  }, [all, search, statusFilter, levelFilter, priorityFilter, sortBy, startDate, endDate])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const goToPage = (p: number) => { if (p >= 1 && p <= totalPages) setPage(p) }

  const toggleStatus = (s: string) => {
    setStatusFilter(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    )
    setPage(1)
  }

  const [exportFormat, setExportFormat] = useState('markdown')

  const handleRetry = async (t: TaskData) => {
    if (!window.confirm(`将复制失败任务「${t.title}」到待确认，是否继续？`)) return
    setRetryingPaths(prev => new Set(prev).add(t.path))
    setRetryMsg('')
    try {
      const result = await importPendingTask(t.markdown)
      setRetryMsg(`✅ ${t.fileName} → 已复制到待确认：${result.fileName}`)
    } catch (e: any) { setRetryMsg(`❌ 重试失败：${e.message}`) }
    setRetryingPaths(prev => { const next = new Set(prev); next.delete(t.path); return next })
  }

  const handleBatchRetryFailed = async () => {
    const failed = filtered.filter(t => t.status === '失败')
    if (failed.length === 0) return
    if (!window.confirm(`将 ${failed.length} 个失败任务全部复制到待确认，是否继续？`)) return
    setRetryingPaths(new Set(failed.map(t => t.path)))
    setRetryMsg('')
    let ok = 0, fail = 0
    for (const t of failed) {
      try {
        await importPendingTask(t.markdown)
        ok++
      } catch { fail++ }
      setRetryingPaths(prev => { const next = new Set(prev); next.delete(t.path); return next })
    }
    setRetryMsg(`✅ 重试完成：成功 ${ok} 个${fail > 0 ? `，失败 ${fail} 个` : ''}`)
  }

  const handleExport = () => {
    if (exportFormat === 'markdown') {
      const lines = filtered.map(t =>
        `- [${t.status}] **${t.title}** | 级别: ${t.level} | 优先级: ${t.priority} | 文件: ${t.fileName}`
      )
      const md = `# 任务导出（共 ${filtered.length} 个）\n\n${lines.join('\n')}`
      navigator.clipboard.writeText(md).then(() => {
        alert(`✅ 已复制 ${filtered.length} 个任务到剪贴板`)
      }).catch(() => {
        alert('❌ 复制失败，请手动复制')
      })
    } else if (exportFormat === 'csv') {
      const bom = '\uFEFF'
      const header = '标题,状态,级别,优先级,负责人,文件名,更新时间'
      const rows = filtered.map(t =>
        `"${t.title}","${t.status}","${t.level}","${t.priority}","${t.owner}","${t.fileName}","${new Date(t.updatedAt).toLocaleString('zh-CN')}"`
      )
      const csv = bom + header + '\n' + rows.join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = `tasks_export_${Date.now()}.csv`; a.click()
      URL.revokeObjectURL(url)
    } else if (exportFormat === 'json') {
      const json = JSON.stringify(filtered.map(t => ({
        title: t.title, status: t.status, level: t.level, priority: t.priority,
        owner: t.owner, fileName: t.fileName, updatedAt: t.updatedAt, path: t.path,
      })), null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = `tasks_export_${Date.now()}.json`; a.click()
      URL.revokeObjectURL(url)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter([])
    setLevelFilter('全部级别')
    setPriorityFilter('全部优先级')
    setSortBy('最近更新优先')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取数据...</div>
  if (error) return <div style={{ color: '#ef4444' }}>本地 API 服务未启动，请运行 npm run server 或 npm run dev:all</div>

  return (
    <div>
      <h2 style={{ marginBottom: 12, color: '#f1f5f9' }}>任务列表（共 {all.length} 个，筛选后 {filtered.length} 个）</h2>

      <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
        placeholder="搜索任务标题、文件名、任务内容……"
        style={{ width: '100%', padding: '8px 12px', borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', fontSize: 13, marginBottom: 12, outline: 'none' }}
      />

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={levelFilter} onChange={e => { setLevelFilter(e.target.value); setPage(1) }} style={selectStyle}>
          {levelFilters.map(f => <option key={f}>{f}</option>)}
        </select>
        <select value={priorityFilter} onChange={e => { setPriorityFilter(e.target.value); setPage(1) }} style={selectStyle}>
          {priorityFilters.map(f => <option key={f}>{f}</option>)}
        </select>
        <select value={sortBy} onChange={e => { setSortBy(e.target.value); setPage(1) }} style={selectStyle}>
          {sortOptions.map(s => <option key={s}>{s}</option>)}
        </select>
        <input type="date" value={startDate} onChange={e => { setStartDate(e.target.value); setPage(1) }}
          style={dateStyle} title="开始日期" />
        <span style={{ color: '#64748b', fontSize: 12 }}>~</span>
        <input type="date" value={endDate} onChange={e => { setEndDate(e.target.value); setPage(1) }}
          style={dateStyle} title="结束日期" />
        <button onClick={clearFilters} style={smBtn('#64748b')}>清除</button>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ color: '#64748b', fontSize: 12 }}>状态：</span>
        {statusOptions.map(s => {
          const active = statusFilter.includes(s)
          const colorMap: Record<string, string> = { '待确认': '#f97316', '待执行': '#3b82f6', '执行中': '#eab308', '已完成': '#22c55e', '失败': '#ef4444', '候选任务': '#6b7280' }
          return (
            <button key={s} onClick={() => toggleStatus(s)}
              style={{
                padding: '3px 10px', borderRadius: 4, border: `1px solid ${colorMap[s]}`,
                background: active ? colorMap[s] : 'transparent',
                color: active ? '#fff' : colorMap[s], cursor: 'pointer', fontSize: 12,
              }}>{s}</button>
          )
        })}
        {statusFilter.length > 0 && (
          <button onClick={() => setStatusFilter([])} style={smBtn('#64748b')}>清除状态</button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={exportFormat} onChange={e => setExportFormat(e.target.value)} style={selectStyle}>
          <option value="markdown">Markdown</option>
          <option value="csv">CSV（Excel）</option>
          <option value="json">JSON</option>
        </select>
        <button onClick={handleExport} disabled={filtered.length === 0}
          style={smBtn('#22c55e')}>📥 导出（{filtered.length} 个）</button>
        {filtered.filter(t => t.status === '失败').length > 0 && (
          <button onClick={handleBatchRetryFailed} disabled={retryingPaths.size > 0}
            style={smBtn('#ef4444')}>🔄 批量重试失败（{filtered.filter(t => t.status === '失败').length} 个）</button>
        )}
      </div>
      {retryMsg && (
        <div style={{ padding: '6px 10px', borderRadius: 4, background: '#1e293b', marginBottom: 8, fontSize: 12, color: retryMsg.startsWith('✅') ? '#22c55e' : '#ef4444' }}>
          {retryMsg}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.length === 0 && <EmptyState icon="📋" title="没有找到匹配任务" description="尝试修改搜索关键词或筛选条件" />}
        {paginated.map((t, i) => (
          <div key={i}>
            <div onClick={() => navigate('/tasks/' + encodeURIComponent(t.path))} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', gap: 4, marginBottom: 2, flexWrap: 'wrap' }}>
                {_taskLabels(t).map((l, i) => <span key={i} style={{ padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 600, color: '#fff', background: l.color }}>{l.label}</span>)}
              </div>
              <TaskCard title={t.title} status={t.status} id={t.id} level={t.level} priority={t.priority} assignee={t.owner} description={t.summary} fileName={t.fileName} />
            </div>
            {t.status === '失败' && (
              <div style={{ marginTop: 4, display: 'flex', gap: 6 }}>
                <button onClick={(e) => { e.stopPropagation(); handleRetry(t) }}
                  disabled={retryingPaths.has(t.path)}
                  style={{ ...smBtn('#ef4444'), padding: '2px 8px', fontSize: 11 }}>
                  {retryingPaths.has(t.path) ? '复制中...' : '🔄 重试到待确认'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
          <span style={{ color: '#64748b', fontSize: 12 }}>
            显示 {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, filtered.length)} 条，共 {filtered.length} 条
          </span>
          <select value={String(pageSize)} onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }} style={{ ...selectStyle, width: 70 }}>
            {[10, 20, 50, 100].map(n => <option key={n}>{n}</option>)}
          </select>
          <div style={{ display: 'flex', gap: 4 }}>
            <button onClick={() => goToPage(1)} disabled={page === 1} style={pageBtn(page === 1)}>«</button>
            <button onClick={() => goToPage(page - 1)} disabled={page === 1} style={pageBtn(page === 1)}>‹</button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const startPage = Math.max(1, Math.min(page - 3, totalPages - 6))
              const p = startPage + i
              if (p > totalPages) return null
              return (
                <button key={p} onClick={() => goToPage(p)}
                  style={{ ...pageBtn(p === page), background: p === page ? '#3b82f6' : 'transparent', color: p === page ? '#fff' : '#cbd5e1' }}>
                  {p}
                </button>
              )
            })}
            <button onClick={() => goToPage(page + 1)} disabled={page === totalPages} style={pageBtn(page === totalPages)}>›</button>
            <button onClick={() => goToPage(totalPages)} disabled={page === totalPages} style={pageBtn(page === totalPages)}>»</button>
          </div>
        </div>
      )}
    </div>
  )
}
const selectStyle: React.CSSProperties = {
  padding: '5px 8px', borderRadius: 4, border: '1px solid #475569',
  background: '#0f172a', color: '#cbd5e1', fontSize: 12, outline: 'none',
}
const dateStyle: React.CSSProperties = {
  padding: '4px 8px', borderRadius: 4, border: '1px solid #475569',
  background: '#0f172a', color: '#cbd5e1', fontSize: 12, outline: 'none', colorScheme: 'dark',
}
const smBtn = (color: string): React.CSSProperties => ({
  padding: '4px 10px', borderRadius: 4, border: `1px solid ${color}`,
  background: 'transparent', color, cursor: 'pointer', fontSize: 12,
})
const pageBtn = (disabled: boolean): React.CSSProperties => ({
  padding: '4px 8px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: disabled ? '#475569' : '#cbd5e1',
  cursor: disabled ? 'default' : 'pointer', fontSize: 12, minWidth: 28,
})
