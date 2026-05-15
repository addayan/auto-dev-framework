import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getLogContent, getLogs, type LogData } from '@/api'

export default function LogDetailPage() {
  const { logKey } = useParams<{ logKey: string }>()
  const navigate = useNavigate()
  const [logInfo, setLogInfo] = useState<LogData | null>(null)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [currentMatch, setCurrentMatch] = useState(0)

  useEffect(() => {
    if (!logKey) { setError('日志标识为空'); setLoading(false); return }
    const decodedPath = decodeURIComponent(logKey)

    getLogs().then(all => {
      const found = all.find(l => l.path === decodedPath)
      if (found) setLogInfo(found)
    }).catch(() => {})

    getLogContent(decodedPath)
      .then(result => { setContent(result.content); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [logKey])

  const lines = useMemo(() => content.split('\n'), [content])

  const matchIndices = useMemo(() => {
    if (!search.trim()) return []
    const q = search.toLowerCase()
    return lines.reduce((acc: number[], line, i) => {
      if (line.toLowerCase().includes(q)) acc.push(i)
      return acc
    }, [])
  }, [lines, search])

  const goToMatch = (dir: number) => {
    if (matchIndices.length === 0) return
    setCurrentMatch(prev => {
      const next = prev + dir
      if (next < 0) return matchIndices.length - 1
      if (next >= matchIndices.length) return 0
      return next
    })
  }

  const highlightText = (text: string) => {
    if (!search.trim()) return text
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
    return parts.map((part) =>
      part.toLowerCase() === search.toLowerCase()
        ? `<mark style="background:#eab30844;color:#eab308;border-radius:2px">${part}</mark>`
        : part
    ).join('')
  }

  const colorLine = (text: string) => {
    if (/ERROR|Exception|failed|失败|报错/.test(text)) return '#ef4444'
    if (/warn|WARN|注意|警告/.test(text)) return '#eab308'
    return '#cbd5e1'
  }

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取日志...</div>
  if (error) return (
    <div>
      <div style={{ color: '#ef4444', marginBottom: 16 }}>读取失败：{error}</div>
      <button onClick={() => navigate('/logs')} style={btnStyle}>← 返回日志列表</button>
    </div>
  )

  return (
    <div>
      <button onClick={() => navigate('/logs')} style={{ ...btnStyle, marginBottom: 16 }}>← 返回日志列表</button>
      <h2 style={{ marginBottom: 8, color: '#f1f5f9' }}>{logInfo?.fileName || '日志详情'}</h2>
      <div style={{ color: '#64748b', fontSize: 12, marginBottom: 16 }}>
        更新时间：{logInfo?.updatedAt ? new Date(logInfo.updatedAt).toLocaleString('zh-CN') : '-'}
        {' | '}大小：{logInfo?.size ? logInfo.size + ' 字节' : '-'}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <input value={search} onChange={e => { setSearch(e.target.value); setCurrentMatch(0) }}
          placeholder="在当前日志中搜索…"
          style={{ flex: 1, padding: '6px 10px', borderRadius: 4, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', fontSize: 13, outline: 'none' }}
        />
        {matchIndices.length > 0 && (
          <>
            <span style={{ color: '#94a3b8', fontSize: 12 }}>找到 {matchIndices.length} 处</span>
            <button onClick={() => goToMatch(-1)} style={navBtn}>↑</button>
            <button onClick={() => goToMatch(1)} style={navBtn}>↓</button>
          </>
        )}
      </div>

      <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 12, borderRadius: 8, maxHeight: 600, overflow: 'auto', border: '1px solid #334155', fontFamily: 'monospace', lineHeight: 1.6 }}>
        {lines.map((line, i) => {
          const isMatch = matchIndices.includes(i)
          const isCurrent = isMatch && matchIndices.indexOf(i) === currentMatch
          return (
            <div key={i} style={{ display: 'flex', background: isCurrent ? '#3b82f622' : 'transparent' }} id={`L${i}`}>
              <span style={{ color: '#475569', userSelect: 'none', minWidth: 40, textAlign: 'right', paddingRight: 12, flexShrink: 0 }}>{i + 1}</span>
              <span style={{ color: colorLine(line), flex: 1 }} dangerouslySetInnerHTML={{ __html: search ? highlightText(line) : line }} />
            </div>
          )
        }) || '无内容'}
      </pre>
    </div>
  )
}
const btnStyle: React.CSSProperties = {
  padding: '6px 14px', borderRadius: 4, border: '1px solid #475569',
  background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 13,
}
const navBtn: React.CSSProperties = {
  padding: '4px 10px', borderRadius: 4, border: '1px solid #475569',
  background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 12,
}
