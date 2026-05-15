import { useEffect, useState } from 'react'
import { getCollabReports, type CollabReport } from '../api'

export default function CollabReportsPage() {
  const [reports, setReports] = useState<CollabReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<CollabReport | null>(null)

  useEffect(() => {
    getCollabReports()
      .then(data => { setReports(data); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取协作报告...</div>
  if (error) return <div style={{ color: '#ef4444' }}>读取失败：{error}</div>

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>协作报告（共 {reports.length} 个）</h2>
      {reports.length === 0 && <div style={{ color: '#64748b', fontSize: 13 }}>暂无协作报告</div>}

      {!detail ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {reports.map((r, i) => (
            <div key={i} style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer' }}
              onClick={() => setDetail(r)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{r.fileName}</span>
                <span style={{ fontSize: 11, color: '#64748b' }}>{r.dir}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 600, color: '#fff', background: r.type === '报告' ? '#3b82f6' : r.type === '任务建议' ? '#8b5cf6' : '#22c55e' }}>{r.type}</span>
                <span style={{ fontSize: 11, color: '#64748b' }}>{new Date(r.updatedAt).toLocaleString('zh-CN')}</span>
                <span style={{ fontSize: 11, color: '#64748b' }}>{r.size} 字节</span>
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'pre-wrap', maxHeight: 60, overflow: 'hidden' }}>
                {r.preview}...
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <button onClick={() => setDetail(null)} style={{ ...btnStyle, marginBottom: 16 }}>← 返回列表</button>
          <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155', marginBottom: 12 }}>
            <div style={{ fontWeight: 600, color: '#f1f5f9', fontSize: 15, marginBottom: 4 }}>{detail.fileName}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              {detail.dir} | {detail.type} | {new Date(detail.updatedAt).toLocaleString('zh-CN')} | {detail.size} 字节
            </div>
          </div>
          <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 12, borderRadius: 8, maxHeight: 600, overflow: 'auto', border: '1px solid #334155' }}>
            {detail.markdown}
          </pre>
        </div>
      )}
    </div>
  )
}
const btnStyle: React.CSSProperties = {
  padding: '6px 14px', borderRadius: 4, border: '1px solid #475569',
  background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 13,
}
