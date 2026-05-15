import { useEffect, useState, useRef, useCallback } from 'react'
import { getWorkerStatus, getWorkerPreflight, startWorker, stopWorker, type WorkerStatus, type PreflightResult } from '../api'
import { usePageTitle } from '../hooks/usePageTitle'

export default function WorkerPage() {
  usePageTitle('Worker')
  const [status, setStatus] = useState<WorkerStatus | null>(null)
  const [preflight, setPreflight] = useState<PreflightResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState('')
  const [notify, setNotify] = useState('')
  const [cleaningLock, setCleaningLock] = useState(false)
  const [lockCleanMsg, setLockCleanMsg] = useState('')
  const [stableMode, setStableMode] = useState(true)
  const prevRunning = useRef<boolean | null>(null)
  const tickRef = useRef(0)

  const updateLastTime = useCallback(() => {
    const now = Date.now()
    const updateTick = () => {
      const elapsed = Math.floor((Date.now() - now) / 1000)
      if (elapsed < 5) setLastUpdate('刚刚')
      else if (elapsed < 60) setLastUpdate(`${elapsed} 秒前`)
      else setLastUpdate(`${Math.floor(elapsed / 60)} 分钟前`)
    }
    updateTick()
    const timer = setInterval(updateTick, 1000)
    return () => clearInterval(timer)
  }, [])

  const loadStatus = useCallback(async () => {
    try {
      const s = await getWorkerStatus()
      if (prevRunning.current !== null && prevRunning.current !== s.running) {
        const from = prevRunning.current ? '运行中' : '空闲'
        const to = s.running ? '运行中' : '空闲'
        setNotify(`worker 状态已更新：${from} → ${to}`)
        setTimeout(() => setNotify(''), 3000)
      }
      prevRunning.current = s.running
      setStatus(s)
      tickRef.current++
    } catch { /* silent */ }
  }, [])

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([getWorkerStatus(), getWorkerPreflight()])
      .then(([s, p]) => {
        prevRunning.current = s.running
        setStatus(s); setPreflight(p); setLoading(false); updateLastTime()
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [updateLastTime])

  const silentRefresh = useCallback(async () => {
    await loadStatus()
    updateLastTime()
  }, [loadStatus, updateLastTime])

  useEffect(() => {
    load()
    // Fetch stable mode status from config
    fetch('/api/tasks/data?path=' + encodeURIComponent('C:/rpg/auto/config.json'))
      .then(r => r.text())
      .then(text => {
        try {
          const cfg = JSON.parse(text)
          if (cfg.stable_mode && cfg.stable_mode.enabled === true) {
            setStableMode(true)
          } else {
            setStableMode(false)
          }
        } catch {}
      })
      .catch(() => {})
    const timer = setInterval(() => { if (autoRefresh) silentRefresh() }, 10000)
    const handleVisibility = () => {
      if (document.hidden) {
        clearInterval(timer)
      } else if (autoRefresh) {
        silentRefresh()
        setInterval(() => { if (autoRefresh) silentRefresh() }, 10000)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', handleVisibility) }
  }, [autoRefresh, load, silentRefresh])

  const isZombieLock = status?.lockExists && !status.running

  const handleCleanLock = async () => {
    if (!window.confirm('lock 文件存在但 worker 未运行，是否尝试清理僵尸锁？')) return
    setCleaningLock(true); setLockCleanMsg('')
    try {
      const res = await fetch('http://localhost:3721/api/worker/lock-cleanup', { method: 'DELETE' })
      const data = await res.json()
      if (res.ok) { setLockCleanMsg(`✅ ${data.message}`); load() }
      else setLockCleanMsg(`❌ ${data.error}`)
    } catch (e: any) { setLockCleanMsg(`❌ 清理失败：${e.message}`) }
    setCleaningLock(false)
  }

  const healthColor = (h: string) => h === '正常' ? '#22c55e' : h === '注意' ? '#eab308' : '#ef4444'
  const riskColor = (r: string) => r === '低' ? '#22c55e' : r === '中' ? '#eab308' : r === '高' ? '#ef4444' : '#ef4444'

  if (loading) return <div style={{ color: '#94a3b8' }}>正在读取 worker 状态...</div>
  if (error) return <div style={{ color: '#ef4444' }}>{error}</div>

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>Worker 状态</h2>

      {/* 稳定模式提示 */}
      {stableMode && (
        <div style={{ padding: 12, borderRadius: 8, background: '#0f2e1a', border: '1px solid #22c55e', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
            <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 14 }}>🛡️ 稳定模式已开启</span>
            <span style={{ color: '#22c55e', fontSize: 12 }}>MaxTasks: 1 / 3 / 5</span>
          </div>
          <div style={{ color: '#cbd5e1', fontSize: 12, marginTop: 6, lineHeight: 1.6 }}>
            ✓ start-loop 默认禁用<br />
            ✓ REVIEW 不进 inbox，进入 reviews 目录<br />
            ✓ 新任务先进 pending，审核后才进 inbox<br />
            ✓ 核心 scripts 受保护<br />
            ✓ running 残留需人工处理<br />
            <span style={{ color: '#eab308' }}>当前推荐使用 cmd 小批量执行：启动1个.cmd / 启动3个.cmd / 启动5个.cmd</span>
          </div>
        </div>
      )}

      {/* Notify */}
      {notify && (
        <div style={{ padding: '8px 12px', borderRadius: 4, background: '#1e293b', border: '1px solid #eab308', marginBottom: 12, color: '#eab308', fontSize: 13 }}>
          🔄 {notify}
        </div>
      )}

      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, fontSize: 12, color: '#94a3b8', flexWrap: 'wrap' }}>
        <button onClick={() => setAutoRefresh(!autoRefresh)}
          style={{ padding: '3px 10px', borderRadius: 4, border: `1px solid ${autoRefresh ? '#22c55e' : '#475569'}`, background: 'transparent', color: autoRefresh ? '#22c55e' : '#94a3b8', cursor: 'pointer', fontSize: 12 }}>
          {autoRefresh ? '🟢 自动刷新：开' : '⚪ 自动刷新：关'}
        </button>
        <span>上次更新：{lastUpdate}</span>
        <button onClick={() => { silentRefresh(); loadStatus() }} style={{ padding: '3px 10px', borderRadius: 4, border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 12 }}>
          🔄 立即刷新
        </button>
      </div>

      {/* Zombie lock warning */}
      {isZombieLock && (
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #ef4444', marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <span style={{ color: '#ef4444', fontWeight: 600, fontSize: 14 }}>⚠ 疑似僵尸锁</span>
              <span style={{ color: '#94a3b8', fontSize: 12, marginLeft: 8 }}>lock 文件存在但 worker 未运行</span>
            </div>
            <button onClick={handleCleanLock} disabled={cleaningLock}
              style={{ padding: '4px 12px', borderRadius: 4, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>
              {cleaningLock ? '清理中...' : '🗑 清理 lock 文件'}
            </button>
          </div>
          {lockCleanMsg && <div style={{ marginTop: 8, fontSize: 12, color: lockCleanMsg.startsWith('✅') ? '#22c55e' : '#ef4444' }}>{lockCleanMsg}</div>}
        </div>
      )}

      {/* Status overview */}
      {status && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          {[
            ['运行状态', status.running ? '运行中' : '空闲', status.running ? '#22c55e' : '#94a3b8'],
            ['健康状态', status.health, healthColor(status.health)],
            ['worker.lock', status.lockExists ? '存在' : '不存在', status.lockExists ? '#eab308' : '#94a3b8'],
            ['正在执行', String(status.runningCount), status.runningCount > 0 ? '#eab308' : '#94a3b8'],
            ['待执行队列', String(status.inboxCount), status.inboxCount > 0 ? '#3b82f6' : '#94a3b8'],
            ['失败任务', String(status.failedCount), status.failedCount > 0 ? '#ef4444' : '#94a3b8'],
            ['当前模型', status.useOpenCodeCurrentModel ? 'OpenCode 当前默认模型' : status.model, status.useOpenCodeCurrentModel ? '#22c55e' : '#94a3b8'],
            ['最近检查', new Date(status.checkedAt).toLocaleString('zh-CN'), '#64748b'],
          ].map(([k, v, c]) => (
            <div key={k} style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{k}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: c }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {status && (status.warnings.length > 0 || status.errors.length > 0) && (
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #ef4444', marginBottom: 16 }}>
          <div style={{ fontWeight: 600, color: '#ef4444', marginBottom: 8 }}>风险提示</div>
          {status.errors.map((e, i) => <div key={i} style={{ color: '#ef4444', fontSize: 12 }}>❌ {e}</div>)}
          {status.warnings.map((w, i) => <div key={i} style={{ color: '#eab308', fontSize: 12 }}>⚠ {w}</div>)}
        </div>
      )}

      {/* Preflight check */}
      <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: `1px solid ${preflight ? riskColor(preflight.riskLevel) : '#334155'}`, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontWeight: 600, color: '#cbd5e1', fontSize: 14 }}>启动前检查</span>
          <button onClick={() => { getWorkerPreflight().then(p => setPreflight(p)).catch(() => {}) }} style={smBtn}>
            🔄 运行启动前检查
          </button>
        </div>
        {preflight ? (
          <div>
            <div style={{ display: 'flex', gap: 16, marginBottom: 12, flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ fontWeight: 600, color: preflight.canStart ? riskColor(preflight.riskLevel) : '#ef4444' }}>
                {preflight.canStart ? `✅ 可以启动（风险：${preflight.riskLevel}）` : '❌ 禁止启动'}
              </span>
              <span style={{ color: '#94a3b8' }}>{preflight.summary}</span>
            </div>
            {preflight.checks.map((c, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, padding: '6px 0', borderBottom: i < preflight.checks.length - 1 ? '1px solid #334155' : 'none', fontSize: 12 }}>
                <span style={{ color: c.status === '通过' ? '#22c55e' : c.status === '警告' ? '#eab308' : '#ef4444', flexShrink: 0 }}>
                  {c.status === '通过' ? '✅' : c.status === '警告' ? '⚠' : '❌'} {c.name}
                </span>
                <span style={{ color: '#94a3b8' }}>{c.message}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: '#64748b', fontSize: 12 }}>点击「运行启动前检查」评估是否适合启动 worker</div>
        )}
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={async () => {
          if (status?.running) { alert('worker 已在运行中'); return }
          if (preflight && !preflight.canStart) { alert('启动前检查未通过，请先处理阻断问题'); return }
          if (preflight && (preflight.riskLevel === '高' || preflight.riskLevel === '中')) {
            if (!window.confirm(`风险等级为「${preflight.riskLevel}」，确定要启动 worker 吗？`)) return
          }
          try { const r = await startWorker(); alert(r.message); load(); loadStatus() }
          catch (e: any) { alert('启动失败：' + e.message) }
        }} style={{ ...btnStyle(), opacity: status?.running ? 0.4 : 1 }}
        disabled={status?.running}>
          ▶ 启动 worker
        </button>
        <button onClick={async () => {
          if (!status?.running) { alert('worker 未在运行'); return }
          if (!window.confirm('确定要停止 worker 吗？')) return
          try { const r = await stopWorker(); alert(r.message); load(); loadStatus() }
          catch (e: any) { alert('停止失败：' + e.message) }
        }} style={{ ...btnStyle(), opacity: !status?.running ? 0.4 : 1 }}
        disabled={!status?.running}>
          ⏹ 停止 worker
        </button>
        <button onClick={() => { load(); loadStatus() }} style={btnStyle()}>🔄 刷新状态</button>
      </div>
    </div>
  )
}

const smBtn: React.CSSProperties = {
  padding: '4px 10px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 11,
}
const btnStyle = (): React.CSSProperties => ({
  padding: '6px 14px', borderRadius: 4, border: '1px solid #475569',
  background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 13,
})
