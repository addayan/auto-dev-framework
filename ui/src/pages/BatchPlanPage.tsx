import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { importPendingTask, splitBatchPreview, splitBatchSave, getPendingTasks, type SplitTask, type TaskData } from '@/api'
import { usePageTitle } from '@/hooks/usePageTitle'

const strategies = [
  { key: '极速', desc: '每 5 个任务插入 1 个轻检查，适合文档、只读、UI文案', interval: 5, level: '轻量' },
  { key: '标准', desc: '每 3 个任务插入 1 个标准检查，适合一般 UI / 前端开发', interval: 3, level: '标准' },
  { key: '稳健', desc: '每 2 个任务插入 1 个严格检查，适合 API / 写入逻辑', interval: 2, level: '严格' },
  { key: '严格', desc: '每 1 个任务插入 1 个严格检查，适合 worker / 队列操作', interval: 1, level: '严格' },
]

const riskTypes = ['只读/文档', 'UI/前端', 'API/写入', 'worker/队列', '危险操作']

const defaultRiskStrategy: Record<string, string> = {
  '只读/文档': '极速',
  'UI/前端': '标准',
  'API/写入': '稳健',
  'worker/队列': '严格',
  '危险操作': '严格',
}

const CHECK_TASK_TEMPLATES: Record<string, { title: string; items: string[] }> = {
  '极速': {
    title: '轻量阶段检查：第 X 组任务',
    items: ['是否完成任务目标', '是否有明显报错', '是否更新文档', '是否有明显越权修改'],
  },
  '标准': {
    title: '标准阶段验收：第 X 组任务',
    items: ['检查本组任务完成情况', '检查修改文件清单', '检查是否符合安全规则', '检查是否需要复盘', '检查 CHANGELOG 是否更新'],
  },
  '稳健': {
    title: '严格阶段验收：第 X 组任务',
    items: ['检查 API / 写入逻辑风险', '检查路径安全', '检查是否误改 scripts', '检查 pending / inbox / running 状态', '检查日志是否出现异常'],
  },
  '严格': {
    title: '逐项安全审查：第 X 个任务',
    items: ['检查是否修改 worker.ps1', '检查是否修改 C:/rpg/auto/scripts', '检查是否移动/删除任务文件', '检查 worker 状态是否异常', '检查是否需要人工确认'],
  },
}

function generatePlan(batchName: string, _goal: string, tasks: string[], strategy: typeof strategies[0], _riskType: string): string[] {
  const plan: string[] = []
  const checkTemplate = CHECK_TASK_TEMPLATES[strategy.key]
  const interval = strategy.interval
  let groupNum = 0

  for (let i = 0; i < tasks.length; i++) {
    plan.push(tasks[i])
    if ((i + 1) % interval === 0 && i < tasks.length - 1) {
      groupNum++
      const checkTitle = checkTemplate.title.replace('X', String(groupNum))
      let checkMd = `## ${checkTitle}\n\n检查内容：\n`
      for (const item of checkTemplate.items) {
        checkMd += `- [ ] ${item}\n`
      }
      checkMd += '\n- [ ] 不允许删除文件\n- [ ] 不允许移动文件\n- [ ] 不允许修改 C:/rpg/auto/scripts\n- [ ] 不允许修改 worker.ps1\n'
      checkMd += '> 级别：只读 | 安全规则：必须通过才能继续后续任务\n'
      plan.push(checkMd)
    }
  }

  // Final summary
  const summaryMd = `## 批次最终总结：${batchName}\n\n` +
    `### 本批次目标\n${_goal}\n\n` +
    `### 完成了哪些任务\n本次共规划 ${tasks.length} 个任务。\n\n` +
    `### 哪些任务失败或阻塞\n（请完成后填写）\n\n` +
    `### 修改了哪些文件\n（请完成后填写）\n\n` +
    `### 是否违反安全规则\n- [ ] 未违反安全规则\n- [ ] 如有违反请说明\n\n` +
    `### 下一批建议任务\n（请完成后填写）\n\n` +
    `### P0/P1/P2 后续建议\n（请完成后填写）\n\n` +
    `> 级别：只读 | 安全规则：完成后必须复盘\n`
  plan.push(summaryMd)

  return plan
}

function generateMarkdown(batchName: string, goal: string, tasks: string[], strategy: typeof strategies[0], riskType: string, plan: string[]): string {
  const now = new Date()

  let md = `# 批次计划：${batchName}\n\n`
  md += `> 生成时间：${now.toLocaleString('zh-CN')} | 策略：${strategy.key} | 风险类型：${riskType}\n\n`
  md += `---\n\n`
  md += `## 1. 批次信息\n\n`
  md += `| 项目 | 内容 |\n| --- | --- |\n`
  md += `| **批次名称** | ${batchName} |\n`
  md += `| **批次目标** | ${goal} |\n`
  md += `| **效率策略** | ${strategy.key} |\n`
  md += `| **风险类型** | ${riskType} |\n`
  md += `| **任务数量** | ${tasks.length} |\n\n`
  md += `---\n\n`
  md += `## 2. 任务清单\n\n`

  for (let i = 0; i < plan.length; i++) {
    const item = plan[i]
    if (item.startsWith('## ')) {
      md += `\n${item}\n\n---\n\n`
    } else {
      md += `### 任务 ${i + 1}：${item}\n\n`
      md += `- [ ] ${item}\n`
      md += `> 由批次计划自动生成\n\n`
    }
  }

  md += `---\n\n`
  md += `## 安全规则\n\n`
  md += `- [ ] 不允许删除文件\n`
  md += `- [ ] 不允许移动文件\n`
  md += `- [ ] 不允许修改 C:/rpg/auto/scripts\n`
  md += `- [ ] 不允许修改 worker.ps1\n`
  md += `- [ ] 不允许写入 API Key\n`
  md += `- [ ] 大改/危险任务必须先生成只读调研任务\n`
  md += `- [ ] 每组检查任务必须是只读\n`
  md += `- [ ] 最终总结任务必须是只读\n`
  md += `- [ ] 批次失败时应暂停后续任务\n`
  md += `- [ ] 所有任务进入 inbox 前仍需经过 pending 安全审查\n\n`
  md += `---\n\n`
  md += `## 输出要求\n\n`
  md += `- 本批次计划完成后更新 CHANGELOG\n`
  md += `- 本批次计划文件保存到 pending，不直接执行\n`

  return md
}

export default function BatchPlanPage() {
  usePageTitle('批次计划')
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [taskInput, setTaskInput] = useState('')
  const [riskType, setRiskType] = useState('UI/前端')
  const [strategyKey, setStrategyKey] = useState('标准')
  const [plan, setPlan] = useState<string[] | null>(null)
  const [markdown, setMarkdown] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [splitTasks, setSplitTasks] = useState<SplitTask[] | null>(null)
  const [splitting, setSplitting] = useState(false)
  const [splitDetail, setSplitDetail] = useState<SplitTask | null>(null)
  const navigate = useNavigate()

  const strategy = strategies.find(s => s.key === strategyKey) || strategies[1]

  const handleGenerate = () => {
    const lines = taskInput.split('\n').map(l => l.trim()).filter(l => l)
    if (!name.trim() || lines.length === 0) { setMsg('请填写批次名称和至少一个任务'); return }
    const p = generatePlan(name.trim(), goal.trim(), lines, strategy, riskType)
    setPlan(p)
    setMarkdown(generateMarkdown(name.trim(), goal.trim(), lines, strategy, riskType, p))
    setMsg('✅ 批次计划已生成，请预览后保存到待确认')
  }

  const handleSave = async () => {
    if (!markdown) return
    setSaving(true)
    setMsg('')
    try {
      const result = await importPendingTask(markdown, 'batch-plan')
      setMsg(`✅ 批次计划已保存到待确认：${result.fileName}\n请审核后再决定是否拆分执行`)
    } catch (e: any) { setMsg(`❌ 保存失败：${e.message}`) }
    setSaving(false)
  }

  const handleClear = () => {
    setName(''); setGoal(''); setTaskInput(''); setPlan(null); setMarkdown(''); setMsg(''); setSplitTasks(null); setSplitDetail(null)
  }

  function _buildSplitTasks(lines: string[]): { title: string; type: string; goal: string }[] {
    const s = strategies.find(x => x.key === strategyKey) || strategies[1]
    const interval = s.interval
    const tasks: { title: string; type: string; goal: string }[] = []
    let groupNum = 0
    for (let i = 0; i < lines.length; i++) {
      tasks.push({ title: lines[i], type: '普通任务', goal: lines[i] })
      if ((i + 1) % interval === 0 && i < lines.length - 1) {
        groupNum++
        const checkTitle = `${CHECK_TASK_TEMPLATES[s.key].title.replace('X', String(groupNum))}`
        tasks.push({ title: checkTitle, type: '阶段检查任务', goal: `检查第 ${groupNum} 组任务完成情况` })
      }
    }
    tasks.push({ title: `最终总结：${name.trim()}`, type: '最终总结任务', goal: goal.trim() || name.trim() })
    return tasks
  }

  const handleSplitPreview = async () => {
    const lines = taskInput.split('\n').map(l => l.trim()).filter(l => l)
    if (!name.trim() || lines.length === 0) { setMsg('请填写批次名称和至少一个任务'); return }
    setMsg('')
    try {
      const tasks = _buildSplitTasks(lines)
      const result = await splitBatchPreview(name.trim(), riskType, tasks)
      setSplitTasks(result)
      setMsg(`✅ 拆分预览已生成，共 ${result.length} 个任务（含检查/总结）`)
    } catch (e: any) { setMsg(`❌ 拆分预览失败：${e.message}`) }
  }

  const handleSplitSave = async () => {
    if (!splitTasks || splitTasks.length === 0) return
    setSplitting(true); setMsg('')
    try {
      const tasks = splitTasks.map(t => ({ title: t.title, type: t.type, markdown: t.markdown }))
      const result = await splitBatchSave(name.trim(), riskType, tasks)
      const succeed = result.saved.length
      const failCount = result.failed.length
      setMsg(`✅ 已保存 ${succeed} 个任务到待确认${failCount > 0 ? `，${failCount} 个失败` : ''}`)
    } catch (e: any) { setMsg(`❌ 保存失败：${e.message}`) }
    setSplitting(false)
  }

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>批次计划</h2>
      <p style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>批次计划不会直接执行，保存后进入待确认。</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Left: Input */}
        <div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4, display: 'block' }}>批次名称</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="AutoDev Studio v0.5.0 前置开发批次"
              style={inputStyle} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4, display: 'block' }}>批次目标</label>
            <input value={goal} onChange={e => setGoal(e.target.value)} placeholder="完善 worker 安全启动前的任务编排、检查和总结流程"
              style={inputStyle} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4, display: 'block' }}>任务列表（每行一个任务）</label>
            <textarea value={taskInput} onChange={e => setTaskInput(e.target.value)} rows={8}
              placeholder={'完善启动前检查结果跳转\n新增批次计划页面\n生成阶段检查任务\n生成最终总结任务'}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'monospace' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4, display: 'block' }}>效率策略</label>
            <select value={strategyKey} onChange={e => setStrategyKey(e.target.value)} style={selectStyle}>
              {strategies.map(s => <option key={s.key}>{s.key}</option>)}
            </select>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{strategy.desc}</div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4, display: 'block' }}>风险类型</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {riskTypes.map(r => (
                <button key={r} onClick={() => {
                  setRiskType(r)
                  setStrategyKey(defaultRiskStrategy[r])
                }} style={{
                  padding: '4px 10px', borderRadius: 4, border: `1px solid ${r === '危险操作' ? '#ef4444' : '#475569'}`,
                  background: riskType === r ? (r === '危险操作' ? '#ef4444' : '#3b82f6') : 'transparent',
                  color: riskType === r ? '#fff' : r === '危险操作' ? '#ef4444' : '#cbd5e1',
                  cursor: 'pointer', fontSize: 12,
                }}>{r}</button>
              ))}
            </div>
            {riskType === '危险操作' && (
              <div style={{ color: '#ef4444', fontSize: 12, marginTop: 4 }}>⚠ 危险操作仅允许生成只读调研计划，禁止生成执行计划</div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={handleGenerate} disabled={!name.trim() || !taskInput.trim()} style={btnStyle('#3b82f6')}>📋 生成批次计划</button>
            <button onClick={handleSave} disabled={saving || !markdown} style={btnStyle('#22c55e')}>{saving ? '保存中...' : '💾 保存到待确认'}</button>
            <button onClick={handleClear} style={btnStyle('#64748b')}>清空</button>
            <button onClick={() => navigate('/')} style={btnStyle('#475569')}>← 返回首页</button>
          </div>
        </div>

        {/* Right: Preview */}
        <div>
          <h3 style={{ color: '#cbd5e1', fontSize: 14, marginBottom: 8 }}>预览</h3>
          {markdown ? (
            <>
              {plan && (
                <div style={{ marginBottom: 8, fontSize: 12, color: '#94a3b8' }}>
                  共 {plan.length} 个阶段（{plan.filter(p => !p.startsWith('##')).length} 个任务 + {plan.filter(p => p.startsWith('##')).length} 个检查/总结）
                </div>
              )}
              <pre style={{ fontSize: 11, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 12, borderRadius: 8, maxHeight: 600, overflow: 'auto', border: '1px solid #334155' }}>
                {markdown}
              </pre>
            </>
          ) : (
            <div style={{ color: '#64748b', fontSize: 13, padding: 40, textAlign: 'center', background: '#1e293b', borderRadius: 8 }}>
              填写左侧信息后点击「生成批次计划」<br />预览将显示在此处
            </div>
          )}
        </div>
      </div>

      {/* Load batch plan */}
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ color: '#cbd5e1', fontSize: 14, marginBottom: 8 }}>加载已有批次</h3>
        <p style={{ color: '#64748b', fontSize: 12, marginBottom: 8 }}>从待确认中加载已保存的批次计划。</p>
        <DraftBatchLoader key={Date.now()} onLoad={(n, g, tasks) => { setName(n); setGoal(g); setTaskInput(tasks.join('\n')) }} />
      </div>

      {/* Split section */}
      <div style={{ marginTop: 24, marginBottom: 16 }}>
        <h3 style={{ color: '#cbd5e1', fontSize: 14, marginBottom: 8 }}>批次计划拆分</h3>
        <p style={{ color: '#64748b', fontSize: 12, marginBottom: 8 }}>可以把当前批次计划拆成多个待确认任务。拆分后仍然不会执行，需要逐个确认进入队列。</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={handleSplitPreview} disabled={!name.trim() || !taskInput.trim()} style={btnStyle('#8b5cf6')}>📋 预览拆分结果</button>
          <button onClick={handleSplitSave} disabled={splitting || !splitTasks} style={btnStyle('#22c55e')}>{splitting ? '保存中...' : '💾 保存拆分到待确认'}</button>
          <button onClick={() => { setSplitTasks(null); setSplitDetail(null) }} style={btnStyle('#64748b')}>清空拆分结果</button>
        </div>
      </div>

      {splitTasks && splitTasks.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 8 }}>共 {splitTasks.length} 个拆分任务</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {splitTasks.map((t, i) => {
              const isDetail = splitDetail?.seq === t.seq
              const typeColor = t.type === '阶段检查任务' ? '#eab308' : t.type === '最终总结任务' ? '#3b82f6' : '#94a3b8'
              return (
                <div key={i} style={{ padding: 10, borderRadius: 6, background: '#1e293b', border: isDetail ? '2px solid #8b5cf6' : '1px solid #334155' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ color: '#f1f5f9', fontWeight: 600, fontSize: 13 }}>#{t.seq} {t.title}</span>
                      <span style={{ marginLeft: 8, fontSize: 11, color: typeColor }}>[{t.type}]</span>
                      <span style={{ marginLeft: 8, fontSize: 11, color: t.isReadonly ? '#22c55e' : '#eab308' }}>{t.isReadonly ? '只读' : t.level}</span>
                      <span style={{ marginLeft: 8, fontSize: 11, color: '#64748b' }}>{t.mainRole}</span>
                    </div>
                    <button onClick={() => setSplitDetail(isDetail ? null : t)} style={smBtn}>
                      {isDetail ? '收起' : '预览'}
                    </button>
                  </div>
                  {isDetail && (
                    <pre style={{ fontSize: 11, color: '#cbd5e1', whiteSpace: 'pre-wrap', background: '#0f172a', padding: 8, borderRadius: 4, maxHeight: 300, overflow: 'auto', marginTop: 8 }}>
                      {t.markdown}
                    </pre>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {msg && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', fontSize: 13, whiteSpace: 'pre-wrap' }}>
          {msg}
        </div>
      )}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', borderRadius: 4, border: '1px solid #334155',
  background: '#0f172a', color: '#cbd5e1', fontSize: 13, outline: 'none',
}
const selectStyle: React.CSSProperties = {
  padding: '5px 8px', borderRadius: 4, border: '1px solid #475569',
  background: '#0f172a', color: '#cbd5e1', fontSize: 12, outline: 'none',
}
const btnStyle = (color: string): React.CSSProperties => ({
  padding: '6px 14px', borderRadius: 4, border: `1px solid ${color}`,
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 13,
})
const smBtn: React.CSSProperties = {
  padding: '3px 8px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 11,
}

function DraftBatchLoader({ onLoad }: { onLoad: (name: string, goal: string, tasks: string[]) => void }) {
  const [drafts, setDrafts] = useState<TaskData[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    getPendingTasks().then(all => {
      setDrafts(all.filter(t => t.markdown?.includes('批次计划')))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])
  const [selected, setSelected] = useState('')
  const handleLoad = () => {
    const task = drafts.find(t => t.path === selected)
    if (!task) return
    const lines = (task.markdown || '').split('\n')
    const name = lines.find(l => l.includes('批次名称'))?.split('|')[2]?.trim() || task.title
    const goal = lines.find(l => l.includes('批次目标'))?.split('|')[2]?.trim() || ''
    const tasks = lines.filter(l => l.match(/^- \[ \] /)).map(l => l.replace(/^- \[ \] /, '').trim())
    onLoad(name, goal, tasks)
  }
  if (loading) return <div style={{ color: '#64748b', fontSize: 12 }}>加载中...</div>
  if (drafts.length === 0) return <div style={{ color: '#64748b', fontSize: 12 }}>暂无已保存的批次计划</div>
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <select value={selected} onChange={e => setSelected(e.target.value)} style={selectStyle}>
        <option value="">-- 选择批次计划 --</option>
        {drafts.map((d, i) => <option key={i} value={d.path}>{d.title} ({d.fileName})</option>)}
      </select>
      <button onClick={handleLoad} disabled={!selected} style={smBtn}>加载</button>
    </div>
  )
}
