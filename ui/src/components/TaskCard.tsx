import StatusBadge from './StatusBadge'

interface Props {
  title: string
  status: string
  id: string
  level: string
  priority: string
  assignee: string
  description?: string
  fileName?: string
  onView?: () => void
}
const statusSubtext: Record<string, string> = {
  '待确认': '等待你审核',
  '待执行': '等待 worker',
  '执行中': '正在处理',
  '已完成': '已完成',
  '失败': '需要复盘',
  '候选任务': '候选规划',
  '草稿': '候选规划',
}
export default function TaskCard({
  title, status, id, level, priority, assignee, description, fileName, onView,
}: Props) {
  const borderColor = status === '失败' ? '#ef4444' : status === '执行中' ? '#eab308' : status === '待确认' ? '#f97316' : 'transparent'
  return (
    <div style={{
      padding: 12, borderRadius: 8, background: '#1e293b',
      border: `1px solid ${borderColor || '#334155'}`,
      borderLeft: `3px solid ${borderColor || '#334155'}`,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <StatusBadge status={status} />
        <span style={{ fontWeight: 600, fontSize: 14, color: '#f1f5f9' }}>{title}</span>
      </div>
      <div style={{ fontSize: 11, color: status === '失败' ? '#ef4444' : status === '执行中' ? '#eab308' : '#64748b', marginBottom: 4 }}>
        {statusSubtext[status] || ''} | {status}
      </div>
      <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
        ID: {id} | 级别: {level} | 优先级: {priority} | 负责人: {assignee}
      </div>
      {fileName && <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>📄 {fileName}</div>}
      {description && (
        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>
          {description.length > 80 ? description.slice(0, 80) + '...' : description}
        </div>
      )}
      {onView && (
        <button onClick={onView} style={btnStyle}>查看详情</button>
      )}
    </div>
  )
}
const btnStyle: React.CSSProperties = {
  padding: '4px 12px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12,
}
