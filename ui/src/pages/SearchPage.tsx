import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTasks, getPendingTasks, getLogs, type TaskData, type LogData } from '../api'
import { usePageTitle } from '../hooks/usePageTitle'

interface SearchResult {
  type: 'task' | 'log'
  title: string
  subtitle: string
  snippet: string
  path: string
  status?: string
}

export default function SearchPage() {
  usePageTitle('搜索')
  const [tasks, setTasks] = useState<TaskData[]>([])
  const [pending, setPending] = useState<TaskData[]>([])
  const [logs, setLogs] = useState<LogData[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([getTasks(), getPendingTasks(), getLogs()])
      .then(([t, p, l]) => { setTasks(t); setPending(p); setLogs(l); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => { inputRef.current?.focus() }, [])

  const all = useMemo(() => [...pending.map(t => ({ ...t, status: '待确认' })), ...tasks], [tasks, pending])

  const results = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    const r: SearchResult[] = []

    for (const t of all) {
      let snippet = ''
      if (t.title.toLowerCase().includes(q)) snippet = `标题匹配：${t.title}`
      else if (t.fileName.toLowerCase().includes(q)) snippet = `文件名匹配：${t.fileName}`
      else if ((t.summary || '').toLowerCase().includes(q)) snippet = `摘要匹配：${t.summary.slice(0, 100)}`
      else if ((t.markdown || '').toLowerCase().includes(q)) {
        const idx = t.markdown.toLowerCase().indexOf(q)
        const start = Math.max(0, idx - 30)
        snippet = `内容匹配：...${t.markdown.slice(start, start + 80)}...`
      }
      if (snippet) {
        r.push({ type: 'task', title: t.title, subtitle: `${t.status} | ${t.fileName}`, snippet, path: t.path, status: t.status })
      }
    }

    for (const l of logs) {
      let snippet = ''
      if (l.fileName.toLowerCase().includes(q)) snippet = `文件名匹配：${l.fileName}`
      if (l.preview && l.preview.toLowerCase().includes(q)) {
        const idx = l.preview.toLowerCase().indexOf(q)
        const start = Math.max(0, idx - 30)
        snippet = `内容匹配：...${l.preview.slice(start, start + 80)}...`
      }
      if (snippet) {
        r.push({ type: 'log', title: l.fileName, subtitle: new Date(l.updatedAt).toLocaleString('zh-CN'), snippet, path: l.path })
      }
    }

    return r
  }, [all, logs, query])

  const taskResults = results.filter(r => r.type === 'task')
  const logResults = results.filter(r => r.type === 'log')

  if (loading) return <div style={{ color: '#94a3b8' }}>正在加载数据...</div>

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>全局搜索</h2>
      <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)}
        placeholder="搜索任务标题、文件名、Markdown 内容、日志文件名、日志内容……"
        style={{ width: '100%', padding: '10px 14px', borderRadius: 6, border: '1px solid #3b82f6', background: '#1e293b', color: '#cbd5e1', fontSize: 14, outline: 'none', marginBottom: 16 }}
      />

      {query.trim() && (
        <div style={{ marginBottom: 12, fontSize: 13, color: '#64748b' }}>
          共找到 {results.length} 个结果（任务 {taskResults.length} 个，日志 {logResults.length} 条）
        </div>
      )}

      {query.trim() && results.length === 0 && (
        <div style={{ color: '#64748b', fontSize: 14, textAlign: 'center', padding: 40 }}>
          🔍 未找到匹配「{query}」的内容
        </div>
      )}

      {taskResults.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ color: '#3b82f6', fontSize: 14, marginBottom: 8 }}>📋 任务（{taskResults.length} 个）</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {taskResults.map((r, i) => (
              <div key={`task-${i}`} onClick={() => navigate('/tasks/' + encodeURIComponent(r.path))}
                style={{ padding: 10, borderRadius: 6, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, color: '#f1f5f9', fontSize: 13 }}>{r.title}</span>
                  <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 600, color: '#fff', background: statusColor(r.status || '') }}>{r.status}</span>
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>{r.subtitle}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', background: '#0f172a', padding: '4px 8px', borderRadius: 4, fontFamily: 'monospace' }}>{r.snippet}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {logResults.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ color: '#22c55e', fontSize: 14, marginBottom: 8 }}>📜 日志（{logResults.length} 条）</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {logResults.map((r, i) => (
              <div key={`log-${i}`} onClick={() => navigate('/logs/' + encodeURIComponent(r.path))}
                style={{ padding: 10, borderRadius: 6, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer' }}>
                <div style={{ fontWeight: 600, color: '#f1f5f9', fontSize: 13, marginBottom: 4 }}>{r.title}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>{r.subtitle}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', background: '#0f172a', padding: '4px 8px', borderRadius: 4, fontFamily: 'monospace' }}>{r.snippet}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function statusColor(status: string): string {
  switch (status) {
    case '待确认': return '#f97316'
    case '待执行': return '#3b82f6'
    case '执行中': return '#eab308'
    case '已完成': return '#22c55e'
    case '失败': return '#ef4444'
    default: return '#6b7280'
  }
}
