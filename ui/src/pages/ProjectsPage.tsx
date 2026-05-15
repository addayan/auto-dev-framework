const projects = [
  { name: '深宫惊鸿', type: 'Godot 游戏', path: 'C:/rpg/深宫惊鸿系统框架', status: '运行中', queue: 8 },
  { name: '卖家卫士', type: 'React Native App', path: 'C:/projects/seller_guard', status: '待启动', queue: 0 },
  { name: 'Web 示例项目', type: 'Next.js Web', path: 'C:/projects/web_demo', status: '草稿', queue: 2 },
]

export default function ProjectsPage() {
  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>项目列表</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {projects.map((p, i) => (
          <div key={i} style={{ padding: 16, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{p.name}</span>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>{p.type}</span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>路径：{p.path}</div>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>
              <span>状态：{p.status}</span>
              <span>队列：{p.queue} 个任务</span>
            </div>
            <button style={btnStyle}>📂 打开项目</button>
          </div>
        ))}
      </div>
    </div>
  )
}
const btnStyle: React.CSSProperties = {
  padding: '4px 12px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12,
}
