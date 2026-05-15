import { useEffect, useState } from 'react'
import { getNextTasks, deleteTask, importPendingTask, type TaskData } from '@/api'
import { usePageTitle } from '@/hooks/usePageTitle'
import EmptyState from '@/components/EmptyState'

export default function DraftsPage() {
  usePageTitle('候选任务')
  const [tasks, setTasks] = useState<TaskData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedTask, setSelectedTask] = useState<TaskData | null>(null)
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [msg, setMsg] = useState('')

  const loadTasks = () => {
    setLoading(true)
    getNextTasks()
      .then(data => { setTasks(data); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }

  useEffect(() => { loadTasks() }, [])

  const handleSelect = (t: TaskData | null) => {
    setSelectedTask(t)
    setEditing(false)
    if (t) setEditContent(t.markdown)
  }

  const handleDelete = async (t: TaskData) => {
    if (!window.confirm(`确定删除候选任务「${t.title}」？\n\n文件：${t.fileName}`)) return
    setDeleting(t.path)
    setMsg('')
    try {
      const result = await deleteTask(t.path)
      setMsg(`✅ ${result.message}`)
      if (selectedTask?.path === t.path) handleSelect(null)
      loadTasks()
    } catch (e: any) { setMsg(`❌ 删除失败：${e.message}`) }
    setDeleting(null)
  }

  const handleSave = async () => {
    if (!selectedTask) return
    setSaving(true)
    setMsg('')
    try {
      const result = await importPendingTask(editContent)
      setMsg(`✅ 修改已保存到待确认：${result.fileName}`)
      setEditing(false)
      loadTasks()
    } catch (e: any) { setMsg(`❌ 保存失败：${e.message}`) }
    setSaving(false)
  }

  const handleSendToPending = async () => {
    if (!selectedTask) return
    setSending(true)
    setMsg('')
    try {
      const content = editing ? editContent : selectedTask.markdown
      const result = await importPendingTask(content)
      setMsg(`✅ 已发送到待确认：${result.fileName}`)
    } catch (e: any) { setMsg(`❌ 发送失败：${e.message}`) }
    setSending(false)
  }

  if (loading) return <div style={{ color: '#94a3b8', padding: 20 }}>正在读取候选任务...</div>
  if (error) return <div style={{ color: '#ef4444', padding: 20 }}>读取失败：{error}</div>

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>候选任务管理（共 {tasks.length} 个）</h2>
      <p style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>next_tasks 目录下的候选规划任务。点击展开详情，可编辑或发送到待确认。</p>

      {msg && (
        <div style={{ padding: 10, borderRadius: 4, marginBottom: 12, background: '#1e293b', color: '#cbd5e1', fontSize: 13 }}>
          {msg}
        </div>
      )}

      {tasks.length === 0 && <EmptyState icon="📝" title="暂无候选任务" description="候选任务由 planner 自动生成，也可手动创建" />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tasks.map((t, i) => {
          const isSelected = selectedTask?.path === t.path
          return (
            <div key={i}>
              <div style={{
                padding: 12, borderRadius: 8, background: '#1e293b',
                border: isSelected ? '2px solid #3b82f6' : '1px solid #334155',
                cursor: 'pointer',
              }}
                onClick={() => handleSelect(isSelected ? null : t)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 600, color: '#f1f5f9', fontSize: 14 }}>{t.title}</div>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(t) }}
                    disabled={deleting === t.path}
                    style={{ padding: '3px 10px', borderRadius: 4, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>
                    {deleting === t.path ? '删除中...' : '删除'}
                  </button>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  📄 {t.fileName} | 更新：{new Date(t.updatedAt).toLocaleString('zh-CN')}
                </div>
              </div>

              {isSelected && (
                <div style={{ padding: 12, borderRadius: 8, background: '#0f172a', border: '1px solid #334155', marginTop: 4 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12, fontSize: 12, color: '#94a3b8' }}>
                    <div><span style={{ color: '#64748b' }}>文件名：</span>{t.fileName}</div>
                    <div><span style={{ color: '#64748b' }}>状态：</span>{t.status}</div>
                    <div><span style={{ color: '#64748b' }}>级别：</span>{t.level}</div>
                    <div><span style={{ color: '#64748b' }}>优先级：</span>{t.priority}</div>
                    <div><span style={{ color: '#64748b' }}>负责人：</span>{t.owner}</div>
                    <div><span style={{ color: '#64748b' }}>更新时间：</span>{new Date(t.updatedAt).toLocaleString('zh-CN')}</div>
                    <div><span style={{ color: '#64748b' }}>大小：</span>{t.markdown.length} 字符</div>
                  </div>

                  {editing ? (
                    <textarea value={editContent} onChange={e => setEditContent(e.target.value)}
                      style={{ width: '100%', minHeight: 250, padding: 8, borderRadius: 4, border: '1px solid #3b82f6', background: '#020617', color: '#cbd5e1', fontSize: 12, fontFamily: 'monospace', resize: 'vertical', marginBottom: 12 }}
                    />
                  ) : (
                    <pre style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#020617', padding: 8, borderRadius: 4, maxHeight: 400, overflow: 'auto', marginBottom: 12 }}>
                      {t.markdown}
                    </pre>
                  )}

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {editing ? (
                      <>
                        <button onClick={handleSave} disabled={saving}
                          style={{ padding: '5px 12px', borderRadius: 4, border: '1px solid #22c55e', background: 'transparent', color: '#22c55e', cursor: 'pointer', fontSize: 12 }}>
                          {saving ? '保存中...' : '💾 保存修改到待确认'}
                        </button>
                        <button onClick={() => { setEditing(false); setEditContent(t.markdown) }}
                          style={{ padding: '5px 12px', borderRadius: 4, border: '1px solid #64748b', background: 'transparent', color: '#64748b', cursor: 'pointer', fontSize: 12 }}>
                          取消编辑
                        </button>
                      </>
                    ) : (
                      <button onClick={() => { setEditing(true); setEditContent(t.markdown) }}
                        style={{ padding: '5px 12px', borderRadius: 4, border: '1px solid #3b82f6', background: 'transparent', color: '#3b82f6', cursor: 'pointer', fontSize: 12 }}>
                        ✏️ 编辑
                      </button>
                    )}
                    <button onClick={handleSendToPending} disabled={sending}
                      style={{ padding: '5px 12px', borderRadius: 4, border: '1px solid #8b5cf6', background: 'transparent', color: '#8b5cf6', cursor: 'pointer', fontSize: 12 }}>
                      {sending ? '发送中...' : '📨 发送到待确认'}
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(t) }}
                      disabled={deleting === t.path}
                      style={{ padding: '5px 12px', borderRadius: 4, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>
                      {deleting === t.path ? '删除中...' : '🗑 删除'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
