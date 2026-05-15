import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getTaskContent, getTasks, getLogs, importPendingTask, saveTaskFile, type TaskData, type LogData } from '../api'

function generateReviewMarkdown(task: TaskData, logs: LogData[]): string {
  return `# 失败复盘：${task.title}\n\n## 1. 原任务信息\n- 任务文件：${task.fileName}\n- 失败时间：${task.updatedAt ? new Date(task.updatedAt).toLocaleString('zh-CN') : '未知'}\n- 任务状态：失败\n\n## 2. 失败原因\n请根据 failed 任务和相关日志分析失败原因。\n\n## 3. 需要查看的日志\n${logs.slice(0, 5).map(l => `- ${l.fileName}`).join('\n')}\n\n## 4. 修复建议\n请提出小步修复方案。\n\n## 5. 安全要求\n- 不允许删除文件\n- 不允许移动文件\n- 不允许修改 C:/rpg/auto/scripts\n- 不允许修改 worker.ps1\n- 修复前必须先确认失败原因\n`
}

export default function TaskDetailPage() {
  const { taskKey } = useParams<{ taskKey: string }>()
  const navigate = useNavigate()
  const [task, setTask] = useState<TaskData | null>(null)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [reviewMd, setReviewMd] = useState('')
  const [logs, setLogs] = useState<LogData[]>([])
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)

  const decodedPath = taskKey ? decodeURIComponent(taskKey) : ''

  useEffect(() => {
    if (!taskKey) { setError('任务标识为空'); setLoading(false); return }
    getLogs().then(setLogs).catch(() => {})
    getTasks().then(all => {
      const found = all.find(t => t.path === decodedPath)
      if (found) setTask(found)
    }).catch(() => {})
    getTaskContent(decodedPath)
      .then(result => { setContent(result.content); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [taskKey])

  const status = task?.status || ''
  const recentLogs = logs.slice(0, 3)
  const isPending = decodedPath.includes('/pending/')

  const handleSave = async () => {
    setSaving(true); setMsg('')
    try {
      if (isPending) {
        const r = await saveTaskFile(decodedPath, editContent)
        setMsg(`✅ ${r.message}`)
        setContent(editContent)
        setEditing(false)
      } else {
        const r = await importPendingTask(editContent, 'edit')
        setMsg(`✅ 已保存到待确认：${r.fileName}`)
        setEditing(false)
      }
    } catch (e: any) { setMsg(`❌ 保存失败：${e.message}`) }
    setSaving(false)
  }

  const startEdit = () => { setEditContent(content); setEditing(true) }
  const cancelEdit = () => { setEditing(false); setEditContent('') }

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取数据...</div>

  return (
    <div>
      <button onClick={() => navigate('/tasks')} style={{ ...btnStyle(), marginBottom: 16 }}>← 返回任务列表</button>

      {error && <div style={{ color: '#ef4444', marginBottom: 12 }}>读取失败：{error}</div>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <span style={{ fontWeight: 600, fontSize: 18, color: '#f1f5f9' }}>{task?.title || '任务详情'}</span>
        <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600, color: '#fff', background: _statusColor(status) }}>
          {status || '未知'}
        </span>
        {!editing && (
          <button onClick={startEdit} style={smBtn}>✏️ 编辑</button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16, padding: 12, background: '#1e293b', borderRadius: 8 }}>
        {[
          ['文件名', task?.fileName || '-'],
          ['状态', status || '-'],
          ['文件路径', decodedPath],
          ['级别', task?.level || '-'],
          ['优先级', task?.priority || '-'],
          ['负责人', task?.owner || '-'],
          ['更新时间', task?.updatedAt ? new Date(task.updatedAt).toLocaleString('zh-CN') : '-'],
          ['所在目录', decodedPath.split('/').slice(-2, -1)[0] || '-'],
        ].map(([k, v]) => (
          <div key={k} style={{ fontSize: 13, color: '#94a3b8', wordBreak: 'break-all' }}>
            <span style={{ color: '#64748b' }}>{k}：</span>{v}
          </div>
        ))}
      </div>

      {editing ? (
        <>
          <textarea value={editContent} onChange={e => setEditContent(e.target.value)}
            style={{ width: '100%', minHeight: 300, padding: 12, borderRadius: 8, border: '1px solid #3b82f6', background: '#0f172a', color: '#cbd5e1', fontSize: 12, fontFamily: 'monospace', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <button onClick={handleSave} disabled={saving} style={btnStyle('#22c55e')}>
              {saving ? '保存中...' : '💾 保存修改'}
            </button>
            {!isPending && (
              <span style={{ color: '#64748b', fontSize: 11, padding: '6px 0' }}>非 pending 任务，保存后将复制到待确认</span>
            )}
            <button onClick={cancelEdit} style={btnStyle('#64748b')}>取消</button>
          </div>
        </>
      ) : (
        <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 12, borderRadius: 8, maxHeight: 500, overflow: 'auto', border: '1px solid #334155' }}>
          {content || '无内容'}
        </pre>
      )}

      {!editing && (
        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
          {status === '待确认' && <button onClick={() => navigate('/pending')} style={btnStyle('#f97316')}>⏳ 去待确认页</button>}
          {status === '待执行' && <span style={{ color: '#94a3b8', fontSize: 13, padding: '6px 0' }}>等待 worker 执行</span>}
          {status === '执行中' && <span style={{ color: '#eab308', fontSize: 13, padding: '6px 0' }}>⚡ 执行中，请查看日志</span>}
          {status === '失败' && (
            <>
              <button onClick={() => { setReviewMd(generateReviewMarkdown(task!, recentLogs)) }} style={btnStyle('#ef4444')}>📋 生成复盘任务</button>
              <button onClick={() => navigate('/logs')} style={btnStyle('#475569')}>📜 查看日志</button>
            </>
          )}
          <button onClick={() => {/* placeholder */}} style={btnStyle('#475569')}>📂 打开所在目录</button>
        </div>
      )}

      {reviewMd && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #ef4444' }}>
          <h3 style={{ color: '#ef4444', marginBottom: 8, fontSize: 14 }}>复盘 Markdown 预览</h3>
          <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 8, borderRadius: 4, maxHeight: 400, overflow: 'auto' }}>{reviewMd}</pre>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <button onClick={() => navigator.clipboard.writeText(reviewMd).then(() => setMsg('✅ 已复制')).catch(() => {})} style={btnStyle('#3b82f6')}>📋 复制</button>
            <button onClick={async () => { try { const r = await importPendingTask(reviewMd, 'review'); setMsg(`✅ 已保存到待确认：${r.fileName}`); setReviewMd('') } catch (e: any) { setMsg(`❌ ${e.message}`) } }} style={btnStyle('#22c55e')}>💾 保存到待确认</button>
            <button onClick={() => setReviewMd('')} style={btnStyle('#64748b')}>关闭</button>
          </div>
        </div>
      )}

      {msg && <div style={{ marginTop: 8, color: '#cbd5e1', fontSize: 13 }}>{msg}</div>}

      {recentLogs.length > 0 && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: '#1e293b' }}>
          <h3 style={{ color: '#cbd5e1', fontSize: 14, marginBottom: 8 }}>相关日志</h3>
          {recentLogs.map((l, i) => (
            <div key={i} style={{ fontSize: 12, color: '#94a3b8', padding: '4px 0', borderBottom: i < recentLogs.length - 1 ? '1px solid #334155' : 'none', display: 'flex', gap: 8, alignItems: 'center' }}>
              <span>📜 {l.fileName}</span>
              <span style={{ color: '#64748b' }}>{new Date(l.updatedAt).toLocaleString('zh-CN')}</span>
              <button onClick={() => navigate('/logs/' + encodeURIComponent(l.path))} style={{ ...smBtn, marginLeft: 'auto' }}>查看</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function _statusColor(status: string): string {
  switch(status) {
    case '待确认': return '#f97316'
    case '待执行': return '#3b82f6'
    case '执行中': return '#eab308'
    case '已完成': return '#22c55e'
    case '失败': return '#ef4444'
    default: return '#6b7280'
  }
}
const btnStyle = (color = '#475569'): React.CSSProperties => ({
  padding: '6px 14px', borderRadius: 4, border: `1px solid ${color}`,
  background: '#1e293b', color: color === '#475569' ? '#cbd5e1' : color, cursor: 'pointer', fontSize: 13,
})
const smBtn: React.CSSProperties = {
  padding: '3px 8px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 11,
}
