const colorMap: Record<string, string> = {
  '待执行': '#3b82f6',
  '执行中': '#eab308',
  '已完成': '#22c55e',
  '失败': '#ef4444',
  '草稿': '#6b7280',
  '草稿箱': '#6b7280',
}

interface Props { status: string }
export default function StatusBadge({ status }: Props) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: 4,
        fontSize: 12,
        fontWeight: 600,
        color: '#fff',
        backgroundColor: colorMap[status] || '#6b7280',
      }}
    >
      {status}
    </span>
  )
}
