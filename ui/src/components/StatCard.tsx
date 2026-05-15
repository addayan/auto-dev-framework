interface Props {
  label: string
  value: number
  color: string
}
export default function StatCard({ label, value, color }: Props) {
  return (
    <div style={{
      flex: '1 1 120px',
      padding: '12px 8px',
      borderRadius: 8,
      background: '#1e293b',
      textAlign: 'center',
      borderLeft: `3px solid ${color}`,
    }}>
      <div style={{ fontSize: 24, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>{label}</div>
    </div>
  )
}
