import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getLogs, type LogData } from '../api'
import { usePageTitle } from '../hooks/usePageTitle'
import EmptyState from '../components/EmptyState'

const PER_PAGE = 10

export default function LogsPage() {
  usePageTitle('日志')
  const [allLogs, setAllLogs] = useState<LogData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchLog, setSearchLog] = useState('')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()

  useEffect(() => {
    getLogs()
      .then(data => { setAllLogs(data); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const filtered = searchLog.trim()
    ? allLogs.filter(l => l.fileName.toLowerCase().includes(searchLog.toLowerCase()) || (l.preview || '').toLowerCase().includes(searchLog.toLowerCase()))
    : allLogs

  const displayed = filtered.slice(0, page * PER_PAGE)
  const hasMore = displayed.length < filtered.length

  useEffect(() => { setPage(1) }, [searchLog])

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取日志...</div>
  if (error) return <div style={{ color: '#ef4444' }}>本地 API 服务未启动，请运行 npm run server 或 npm run dev:all</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ color: '#f1f5f9' }}>日志（共 {allLogs.length} 个，已显示 {displayed.length} 个）</h2>
      <input value={searchLog} onChange={e => setSearchLog(e.target.value)}
        placeholder="搜索日志文件名或内容预览……"
        style={{ width: '100%', padding: '8px 12px', borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', fontSize: 13, outline: 'none' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {displayed.length === 0 && <EmptyState icon="📜" title="暂无日志" description={searchLog.trim() ? '没有匹配的日志文件' : 'worker 执行任务后会产生日志'} />}
        {displayed.map((log, i) => (
          <div key={i} style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: '#f1f5f9', fontWeight: 600 }}>{log.fileName}</span>
              <span style={{ fontSize: 12, color: '#64748b' }}>{log.size} 字节</span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>
              更新：{new Date(log.updatedAt).toLocaleString('zh-CN')}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'pre-wrap', maxHeight: 60, overflow: 'hidden', marginBottom: 8, fontFamily: 'monospace' }}>
              {(log.preview || '(空)').slice(0, 200)}
            </div>
            <button onClick={() => navigate('/logs/' + encodeURIComponent(log.path))} style={btnStyle}>查看详情</button>
          </div>
        ))}
      </div>
      {hasMore && (
        <div style={{ textAlign: 'center' }}>
          <button onClick={() => setPage(p => p + 1)} style={btnStyle}>
            加载更多（已显示 {displayed.length} / {filtered.length}）
          </button>
        </div>
      )}
      {!hasMore && filtered.length > PER_PAGE && (
        <div style={{ textAlign: 'center', color: '#64748b', fontSize: 12 }}>已显示全部 {filtered.length} 条日志</div>
      )}
    </div>
  )
}
const btnStyle: React.CSSProperties = {
  padding: '6px 14px', borderRadius: 4, border: '1px solid #475569',
  background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 13,
}
