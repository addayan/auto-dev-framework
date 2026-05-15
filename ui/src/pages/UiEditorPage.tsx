import { useState } from "react"

const pages = ['首页仪表盘', '任务列表', '任务详情', '草稿箱']
const regions: Record<string, string[]> = {
  '首页仪表盘': ['顶部栏', '左侧导航', '状态统计区', '今日建议', '最近任务'],
  '任务列表': ['顶部栏', '左侧导航', '筛选按钮', '任务卡片区'],
  '任务详情': ['顶部栏', '左侧导航', '任务信息', '操作按钮'],
  '草稿箱': ['顶部栏', '左侧导航', '草稿操作区', '草稿列表'],
}
const densityOptions = ['紧凑', '标准', '宽松']

export default function UiEditorPage() {
  const [page, setPage] = useState('首页仪表盘')
  const [region, setRegion] = useState('状态统计区')
  const [columns, setColumns] = useState(2)
  const [density, setDensity] = useState('紧凑')
  const [showIcon, setShowIcon] = useState(true)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <div>
        <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>UI 编辑器</h2>
        <div style={{ marginBottom: 12 }}>
          <label style={{ color: '#94a3b8', fontSize: 13 }}>选择页面：</label>
          <select value={page} onChange={e => { setPage(e.target.value); setRegion(regions[e.target.value][0]) }}
            style={selectStyle}>
            {pages.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ color: '#94a3b8', fontSize: 13 }}>选择区域：</label>
          <select value={region} onChange={e => setRegion(e.target.value)} style={selectStyle}>
            {(regions[page] || []).map(r => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div style={{ background: '#1e293b', padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ marginBottom: 8, color: '#cbd5e1', fontSize: 13, fontWeight: 600 }}>属性编辑</div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ color: '#94a3b8', fontSize: 12 }}>按钮排列：</label>
            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
              {[1, 2, 3].map(n => (
                <button key={n} onClick={() => setColumns(n)}
                  style={{ flex: 1, padding: '4px 8px', borderRadius: 4, border: '1px solid #475569',
                    background: columns === n ? '#3b82f6' : 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12 }}>
                  {n}列
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ color: '#94a3b8', fontSize: 12 }}>卡片密度：</label>
            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
              {densityOptions.map(d => (
                <button key={d} onClick={() => setDensity(d)}
                  style={{ flex: 1, padding: '4px 8px', borderRadius: 4, border: '1px solid #475569',
                    background: density === d ? '#3b82f6' : 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12 }}>
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#cbd5e1', fontSize: 12 }}>
              <input type="checkbox" checked={showIcon} onChange={e => setShowIcon(e.target.checked)} />
              显示图标
            </label>
          </div>
        </div>
        <div style={{ background: '#1e293b', padding: 12, borderRadius: 8 }}>
          <div style={{ color: '#cbd5e1', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>输出配置</div>
          <pre style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'pre-wrap' }}>
{JSON.stringify({ page, region, columns, density, showIcon }, null, 2)}
          </pre>
        </div>
      </div>
      <div>
        <h3 style={{ marginBottom: 12, color: '#cbd5e1' }}>预览</h3>
        <div style={{ background: '#1e293b', borderRadius: 8, padding: 16, minHeight: 300, border: '1px solid #334155' }}>
          <div style={{ color: '#94a3b8', fontSize: 13, marginBottom: 12 }}>
            📄 当前预览：{page} → {region}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: density === '紧凑' ? 4 : density === '标准' ? 8 : 16 }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{
                padding: density === '紧凑' ? 6 : density === '标准' ? 10 : 14,
                borderRadius: 4, background: '#0f172a', border: '1px solid #334155',
                color: '#64748b', fontSize: 12, textAlign: 'center',
              }}>
                {showIcon ? '📋 ' : ''}示例卡片 {i + 1}
              </div>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 12, background: '#1e293b', padding: 12, borderRadius: 8 }}>
          <div style={{ color: '#cbd5e1', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>修改说明</div>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>
            将「{region}」的卡片排列改为 {columns} 列，密度为「{density}」，{showIcon ? '显示' : '不显示'}图标。
          </div>
        </div>
      </div>
    </div>
  )
}
const selectStyle: React.CSSProperties = {
  marginLeft: 8, padding: '4px 8px', borderRadius: 4, border: '1px solid #475569',
  background: '#0f172a', color: '#cbd5e1', fontSize: 13,
}
