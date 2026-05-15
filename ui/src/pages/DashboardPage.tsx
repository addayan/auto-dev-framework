import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePageTitle } from '@/hooks/usePageTitle'
import StatCard from '@/components/StatCard'
import TaskCard from '@/components/TaskCard'
import { getStatus, getTasks, getPendingTasks, getLogs, getWorkerStatus, getWorkerPreflight, type StatusData, type TaskData, type LogData, type WorkerStatus, type PreflightResult } from '@/api'
import EmptyState from '@/components/EmptyState'

const DEFAULT_COLOR = '#475569'

export default function DashboardPage() {
  usePageTitle('首页')
  const [status, setStatus] = useState<StatusData | null>(null)
  const [failedTasks, setFailedTasks] = useState<TaskData[]>([])
  const [doneTasks, setDoneTasks] = useState<TaskData[]>([])
  const [pendingTasks, setPendingTasks] = useState<TaskData[]>([])
  const [runningTasks, setRunningTasks] = useState<TaskData[]>([])
  const [recentLogs, setRecentLogs] = useState<LogData[]>([])
  const [workerStatus, setWorkerStatus] = useState<WorkerStatus | null>(null)
  const [preflight, setPreflight] = useState<PreflightResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([getStatus(), getTasks(), getPendingTasks(), getLogs(), getWorkerStatus(), getWorkerPreflight().catch(() => null)])
      .then(([s, tasks, pending, logs, w, p]) => {
        setStatus(s)
        setFailedTasks(tasks.filter(t => t.status === '失败').slice(0, 3))
        setDoneTasks(tasks.filter(t => t.status === '已完成').slice(0, 5))
        setPendingTasks(pending.slice(0, 3))
        setRunningTasks(tasks.filter(t => t.status === '执行中').slice(0, 3))
        setRecentLogs(logs.slice(0, 3))
        setWorkerStatus(w)
        setPreflight(p)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
    let timer = setInterval(() => {
      getStatus().then(s => setStatus(s)).catch(() => {})
    }, 30000)
    const onVisibility = () => {
      if (document.hidden) {
        clearInterval(timer)
      } else {
        getStatus().then(s => setStatus(s)).catch(() => {})
        timer = setInterval(() => {
          getStatus().then(s => setStatus(s)).catch(() => {})
        }, 30000)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility) }
  }, [])

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取数据...</div>
  if (error) return <div style={{ color: '#ef4444' }}>本地 API 服务未启动，请运行 npm run server 或 npm run dev:all</div>

  const c = status?.counts || {}
  const failedCount = c.failed || 0
  const pendingCount = c.pending || 0
  const runningCount = c.running || 0
  const inboxCount = c.inbox || 0

  const statColor = (label: string, count: number): string => {
    if (label === '待确认' && count > 0) return '#f97316'
    if (label === '失败' && count > 0) return '#ef4444'
    if (label === '执行中' && count > 0) return '#eab308'
    return DEFAULT_COLOR
  }

  let todayTip = '当前任务状态平稳，可以规划下一步'
  if (failedCount > 0) todayTip = `有 ${failedCount} 个失败任务需要复盘`
  else if (pendingCount > 0) todayTip = `有 ${pendingCount} 个待确认任务需要审核`
  else if (runningCount > 0) todayTip = `有 ${runningCount} 个任务正在执行`

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>首页仪表盘</h2>

      {/* 稳定模式提示 */}
      <div style={{ padding: 12, borderRadius: 8, background: '#0f2e1a', border: '1px solid #22c55e', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 14 }}>🛡️ 稳定模式已开启</span>
            <span style={{ color: '#94a3b8', fontSize: 12, marginLeft: 8 }}>轻量 · 稳定 · 可控</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ padding: '2px 8px', borderRadius: 4, background: '#1e293b', color: '#22c55e', fontSize: 11, border: '1px solid #22c55e' }}>启动1个</span>
            <span style={{ padding: '2px 8px', borderRadius: 4, background: '#1e293b', color: '#eab308', fontSize: 11, border: '1px solid #eab308' }}>启动3个</span>
            <span style={{ padding: '2px 8px', borderRadius: 4, background: '#1e293b', color: '#ef4444', fontSize: 11, border: '1px solid #ef4444' }}>启动5个</span>
          </div>
        </div>
        <div style={{ color: '#cbd5e1', fontSize: 12, marginTop: 6, lineHeight: 1.6 }}>
          ✓ 不建议启动无限循环。请使用 启动1个.cmd / 启动3个.cmd / 启动5个.cmd 按需执行。<br />
          {inboxCount > 0 && `✓ inbox 中有 ${inboxCount} 个任务等待执行`}
          {runningCount > 0 && `⚠ running 中有 ${runningCount} 个任务正在执行`}
        </div>
      </div>

      {/* 今日重点 */}
      <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: `1px solid ${failedCount > 0 ? '#ef4444' : pendingCount > 0 ? '#f97316' : '#334155'}`, marginBottom: 16 }}>
        <div style={{ color: failedCount > 0 ? '#ef4444' : pendingCount > 0 ? '#f97316' : '#94a3b8', fontSize: 14, fontWeight: 600 }}>💡 今日重点</div>
        <div style={{ color: '#cbd5e1', fontSize: 13, marginTop: 4 }}>{todayTip}</div>
      </div>

      {/* Stats with dynamic colors */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <StatCard label="待确认" value={c.pending || 0} color={statColor('待确认', c.pending || 0)} />
        <StatCard label="待执行" value={c.inbox || 0} color={statColor('待执行', c.inbox || 0)} />
        <StatCard label="执行中" value={c.running || 0} color={statColor('执行中', c.running || 0)} />
        <StatCard label="已完成" value={c.done || 0} color={statColor('已完成', c.done || 0)} />
        <StatCard label="失败" value={c.failed || 0} color={statColor('失败', c.failed || 0)} />
        <StatCard label="候选任务" value={c.next_tasks || 0} color={statColor('候选任务', c.next_tasks || 0)} />
      </div>

      {/* Pipeline flow */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 16, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
        {[
          { label: '候选任务', count: c.next_tasks || 0, color: '#6b7280', path: '/drafts' },
          { label: '待确认', count: c.pending || 0, color: '#f97316', path: '/pending' },
          { label: '待执行', count: c.inbox || 0, color: '#3b82f6', path: '/tasks' },
          { label: '执行中', count: c.running || 0, color: '#eab308', path: '/tasks' },
          { label: '已完成', count: c.done || 0, color: '#22c55e', path: '/tasks' },
          { label: '失败', count: c.failed || 0, color: '#ef4444', path: '/tasks' },
        ].map((stage, i) => (
          <div key={stage.label} style={{ display: 'flex', alignItems: 'center' }}>
            <div onClick={() => navigate(stage.path)} style={{ cursor: 'pointer', textAlign: 'center', padding: '8px 6px', minWidth: 70, background: '#1e293b', borderRadius: 6, border: `1px solid ${stage.count > 0 ? stage.color : '#334155'}` }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: stage.count > 0 ? stage.color : '#64748b' }}>{stage.count}</div>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{stage.label}</div>
            </div>
            {i < 5 && <div style={{ color: '#334155', fontSize: 14, margin: '0 4px' }}>→</div>}
          </div>
        ))}
      </div>
      {c.pending > 5 && <div style={{ color: '#f97316', fontSize: 12, marginBottom: 12, textAlign: 'center' }}>⚠ 待确认积压（{c.pending} 个），建议尽快审核</div>}
      {c.failed > 3 && <div style={{ color: '#ef4444', fontSize: 12, marginBottom: 12, textAlign: 'center' }}>⚠ 失败任务较多（{c.failed} 个），建议优先复盘</div>}
      {c.running === 0 && c.inbox > 0 && <div style={{ color: '#eab308', fontSize: 12, marginBottom: 12, textAlign: 'center' }}>💡 inbox 有 {c.inbox} 个任务但 worker 未运行</div>}

      {/* Quick action 2-row grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 16 }}>
        <button onClick={() => navigate('/pending')} style={linkBtn(pendingCount > 0 ? '#f97316' : DEFAULT_COLOR)}>⏳ 查看待确认</button>
        <button onClick={() => navigate('/tasks')} style={linkBtn(failedCount > 0 ? '#ef4444' : DEFAULT_COLOR)}>❌ 查看失败任务</button>
        <button onClick={() => navigate('/tasks')} style={linkBtn(runningCount > 0 ? '#eab308' : DEFAULT_COLOR)}>⚡ 查看执行中</button>
        <button onClick={() => navigate('/batch-plan')} style={linkBtn('#8b5cf6')}>📋 新建批次计划</button>
        <button onClick={() => navigate('/logs')} style={linkBtn('#3b82f6')}>📜 查看日志</button>
        <button onClick={() => navigate('/collab-reports')} style={linkBtn('#3b82f6')}>📊 查看协作报告</button>
      </div>

      {/* System status summary */}
      <div style={{ display: 'grid', gridTemplateColumns: preflight || workerStatus ? '1fr 1fr' : '1fr', gap: 12, marginBottom: 16 }}>
        <div style={{ padding: 12, background: '#1e293b', borderRadius: 8, border: '1px solid #334155' }}>
          <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 8 }}>📁 项目路径</div>
          <div style={{ color: '#cbd5e1', fontSize: 13 }}>{status?.projectRoot || '-'}</div>
          <div style={{ color: '#64748b', fontSize: 11, marginTop: 4 }}>Auto 根：{status?.autoRoot}</div>
        </div>
        {workerStatus && (
          <div style={{ padding: 12, background: '#1e293b', borderRadius: 8, border: `1px solid ${workerStatus.health === '正常' ? '#22c55e' : workerStatus.health === '注意' ? '#eab308' : '#ef4444'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>🤖 Worker 状态</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: workerStatus.health === '正常' ? '#22c55e' : workerStatus.health === '注意' ? '#eab308' : '#ef4444' }}>
                ● {workerStatus.health}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#cbd5e1' }}>
              {workerStatus.running ? '🟢 运行中' : '⚪ 空闲'} | 📥 {workerStatus.inboxCount} 待执行 | ❌ {workerStatus.failedCount} 失败
            </div>
            <div style={{ fontSize: 11, color: workerStatus.useOpenCodeCurrentModel ? '#22c55e' : '#64748b', marginTop: 4 }}>
              🧠 {workerStatus.useOpenCodeCurrentModel ? 'OpenCode 当前默认模型' : workerStatus.model}
            </div>
          </div>
        )}
        {preflight && (
          <div style={{ padding: 12, background: '#1e293b', borderRadius: 8, border: `1px solid ${preflight.canStart ? (preflight.riskLevel === '低' ? '#22c55e' : '#eab308') : '#ef4444'}` }}>
            <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 6 }}>🛡 启动前检查</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: preflight.canStart ? (preflight.riskLevel === '低' ? '#22c55e' : '#eab308') : '#ef4444' }}>
              {preflight.canStart ? `✅ 可以启动（${preflight.riskLevel}）` : '❌ 禁止启动'}
            </div>
          </div>
        )}
      </div>

      {/* Recent activity timeline */}
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 8, color: '#cbd5e1', fontSize: 14 }}>最近活动时间线</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {doneTasks.map((t, i) => (
            <div key={`done-${i}`} style={{ padding: '6px 10px', borderRadius: 4, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={() => navigate('/tasks/' + encodeURIComponent(t.path))}>
              <span style={{ fontSize: 11, color: '#64748b', minWidth: 120, flexShrink: 0 }}>{new Date(t.updatedAt).toLocaleString('zh-CN')}</span>
              <span style={{ fontSize: 11, color: '#22c55e', minWidth: 40 }}>已完成</span>
              <span style={{ fontSize: 12, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.fileName}</span>
            </div>
          ))}
          {failedTasks.map((t, i) => (
            <div key={`fail-${i}`} style={{ padding: '6px 10px', borderRadius: 4, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={() => navigate('/tasks/' + encodeURIComponent(t.path))}>
              <span style={{ fontSize: 11, color: '#64748b', minWidth: 120, flexShrink: 0 }}>{new Date(t.updatedAt).toLocaleString('zh-CN')}</span>
              <span style={{ fontSize: 11, color: '#ef4444', minWidth: 40 }}>失败</span>
              <span style={{ fontSize: 12, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.fileName}</span>
            </div>
          ))}
          {recentLogs.map((l, i) => (
            <div key={`log-${i}`} style={{ padding: '6px 10px', borderRadius: 4, background: '#1e293b', border: '1px solid #334155', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={() => navigate('/logs/' + encodeURIComponent(l.path))}>
              <span style={{ fontSize: 11, color: '#64748b', minWidth: 120, flexShrink: 0 }}>{new Date(l.updatedAt).toLocaleString('zh-CN')}</span>
              <span style={{ fontSize: 11, color: '#3b82f6', minWidth: 40 }}>日志</span>
              <span style={{ fontSize: 12, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.fileName}</span>
            </div>
          ))}
          {doneTasks.length === 0 && failedTasks.length === 0 && recentLogs.length === 0 && (
            <EmptyState icon="📊" title="暂无活动记录" description="完成任务后会自动显示在时间线中" />
          )}
        </div>
      </div>

      {/* Task sections */}
      {pendingTasks.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 8, color: '#f97316', fontSize: 14 }}>
            最近待确认任务（{pendingTasks.length} 个
            {pendingTasks.filter(t => t.fileName.startsWith('BATCHTASK_')).length > 0 && `，批次 ${pendingTasks.filter(t => t.fileName.startsWith('BATCHTASK_')).length} 个`}
            {pendingTasks.filter(t => t.markdown?.includes('阶段检查任务')).length > 0 && `，检查 ${pendingTasks.filter(t => t.markdown?.includes('阶段检查任务')).length} 个`}
            {pendingTasks.filter(t => t.markdown?.includes('最终总结任务')).length > 0 && `，总结 ${pendingTasks.filter(t => t.markdown?.includes('最终总结任务')).length} 个`}
            ）
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {pendingTasks.map((t, i) => (
              <div key={i} onClick={() => navigate('/pending')} style={{ cursor: 'pointer' }}>
                <TaskCard title={t.title} status={t.status} id={t.id} level={t.level} priority={t.priority} assignee={t.owner} description={t.summary} fileName={t.fileName} />
              </div>
            ))}
          </div>
        </div>
      )}

      {runningTasks.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 8, color: '#eab308', fontSize: 14 }}>最近执行中任务</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {runningTasks.map((t, i) => (
              <div key={i} onClick={() => navigate('/tasks/' + encodeURIComponent(t.path))} style={{ cursor: 'pointer' }}>
                <TaskCard title={t.title} status={t.status} id={t.id} level={t.level} priority={t.priority} assignee={t.owner} description={t.summary} fileName={t.fileName} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const linkBtn = (color: string): React.CSSProperties => ({
  padding: '6px 14px', borderRadius: 4, border: `1px solid ${color}`,
  background: 'transparent', color, cursor: 'pointer', fontSize: 13,
})
