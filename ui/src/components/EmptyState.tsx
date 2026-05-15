interface Props {
  icon: string
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
}

export default function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#94a3b8', marginBottom: 8 }}>{title}</div>
      {description && <div style={{ fontSize: 13, maxWidth: 360, margin: '0 auto 16px', lineHeight: 1.5 }}>{description}</div>}
      {action && (
        <button onClick={action.onClick} style={{
          padding: '6px 16px', borderRadius: 4, border: '1px solid #3b82f6',
          background: 'transparent', color: '#3b82f6', cursor: 'pointer', fontSize: 13,
        }}>
          {action.label}
        </button>
      )}
    </div>
  )
}
