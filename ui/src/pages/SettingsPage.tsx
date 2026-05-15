import { useEffect, useState } from 'react'
import { getStatus, type StatusData } from '../api'

const HEALTH_CHECKS = ['pending', 'inbox', 'running', 'done', 'failed', 'logs', 'next_tasks']

export default function SettingsPage() {
  const [status, setStatus] = useState<StatusData | null>(null)
  const [dirs, setDirs] = useState<Record<string, boolean>>({})
  const [healthExtra, setHealthExtra] = useState<{ lockExists: boolean } | null>(null)
  const [copied, setCopied] = useState('')
  const [scripts, setScripts] = useState<Record<string, boolean | null>>({
    'worker.ps1': null,
    'start-worker.ps1': null,
    'stop-worker.ps1': null,
  })
  const [stableModeConfig, setStableModeConfig] = useState<Record<string, any> | null>(null)

  useEffect(() => {
    getStatus().then(s => {
      setStatus(s)
      const base = s.projectRoot || 'C:/rpg/auto/projects/shengong'
      const results: Record<string, boolean> = {}
      for (const dir of HEALTH_CHECKS) {
        results[dir] = false
        fetch(`http://localhost:3721/api/tasks/data?path=${encodeURIComponent(base + '/' + dir)}`)
          .then(r => { results[dir] = r.ok }).catch(() => {})
      }
      setDirs(results)
    }).catch(() => {})

    fetch('http://localhost:3721/api/worker/status')
      .then(r => r.json()).then(data => setHealthExtra({ lockExists: data.lockExists })).catch(() => {})

    // Fetch stable_mode config
    fetch('http://localhost:3721/api/tasks/data?path=' + encodeURIComponent('C:/rpg/auto/config.json'))
      .then(r => r.text())
      .then(text => {
        try {
          const cfg = JSON.parse(text)
          if (cfg.stable_mode) {
            setStableModeConfig(cfg.stable_mode)
          }
        } catch {}
      })
      .catch(() => {})

    const scriptBase = 'C:/rpg/auto/scripts'
    for (const name of Object.keys(scripts)) {
      fetch(`http://localhost:3721/api/tasks/data?path=${encodeURIComponent(scriptBase + '/' + name)}`)
        .then(r => setScripts(prev => ({ ...prev, [name]: r.ok })))
        .catch(() => setScripts(prev => ({ ...prev, [name]: false })))
    }
  }, [])

  const copyPath = async (path: string, label: string) => {
    try {
      await navigator.clipboard.writeText(path)
      setCopied(`${label} 已复制`)
      setTimeout(() => setCopied(''), 2000)
    } catch { setCopied('复制失败'); setTimeout(() => setCopied(''), 2000) }
  }

  const items = [
    ['Auto 根目录', status?.autoRoot || 'C:/rpg/auto'],
    ['当前项目', status?.projectName || 'shengong'],
    ['待确认目录', (status?.projectRoot || 'C:/rpg/auto/projects/shengong') + '/pending'],
    ['候选任务目录', (status?.projectRoot || 'C:/rpg/auto/projects/shengong') + '/next_tasks'],
    ['待执行目录', (status?.projectRoot || 'C:/rpg/auto/projects/shengong') + '/inbox'],
    ['任务目录', status?.projectRoot || 'C:/rpg/auto/projects/shengong'],
  ]
  const workerScripts = [
    ['worker.ps1', 'C:/rpg/auto/scripts/worker.ps1'],
    ['start-worker.ps1', 'C:/rpg/auto/scripts/start-worker.ps1'],
    ['stop-worker.ps1', 'C:/rpg/auto/scripts/stop-worker.ps1'],
  ]

  return (
    <div>
      <h2 style={{ marginBottom: 16, color: '#f1f5f9' }}>设置</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items.map(([k, v]) => (
          <div key={k} style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{k}</div>
            <div style={{ fontSize: 13, color: '#e2e8f0', wordBreak: 'break-all', marginBottom: 6 }}>{v}</div>
            <button onClick={() => copyPath(v, k)} style={smBtn}>
              {copied.startsWith(k) ? '✅ 已复制' : '📋 复制路径'}
            </button>
          </div>
        ))}

        {/* Worker scripts */}
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>Worker 脚本</div>
          {workerScripts.map(([name, fullPath]) => (
            <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: 13 }}>
              <span style={{ color: '#94a3b8', minWidth: 120 }}>{name}</span>
              <span style={{ color: scripts[name] === null ? '#64748b' : scripts[name] ? '#22c55e' : '#ef4444', fontSize: 12 }}>
                {scripts[name] === null ? '检查中...' : scripts[name] ? '✅ 存在' : '❌ 不存在'}
              </span>
              <button onClick={() => copyPath(fullPath, name)} style={smBtn}>📋 复制路径</button>
            </div>
          ))}
        </div>

        {/* Directory health */}
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>项目健康检查</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
            {HEALTH_CHECKS.map(dir => (
              <div key={dir} style={{ fontSize: 12, color: dirs[dir] ? '#22c55e' : '#ef4444' }}>
                {dirs[dir] ? '✅' : '❌'} {dir}
              </div>
            ))}
            <div style={{ fontSize: 12, color: healthExtra?.lockExists ? '#eab308' : '#22c55e' }}>
              {healthExtra?.lockExists ? '⚠' : '✅'} worker.lock
            </div>
          </div>
        </div>

        {/* Stable mode config */}
        {stableModeConfig && (
          <div style={{ padding: 12, borderRadius: 8, background: '#0f2e1a', border: '1px solid #22c55e' }}>
            <div style={{ fontSize: 12, color: '#22c55e', marginBottom: 8, fontWeight: 600 }}>🛡️ 稳定模式配置</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.8 }}>
              {stableModeConfig.enabled !== undefined && (
                <div>✓ 稳定模式：{stableModeConfig.enabled ? '开启' : '关闭'}</div>
              )}
              {stableModeConfig.disable_start_loop_by_default !== undefined && (
                <div>✓ start-loop 默认禁用：{stableModeConfig.disable_start_loop_by_default ? '是' : '否'}</div>
              )}
              {stableModeConfig.no_review_to_inbox !== undefined && (
                <div>✓ REVIEW 不进 inbox：{stableModeConfig.no_review_to_inbox ? '是（进入 reviews 目录）' : '否'}</div>
              )}
              {stableModeConfig.no_auto_cleanup_running_to_inbox !== undefined && (
                <div>✓ running 残留不回 inbox：{stableModeConfig.no_auto_cleanup_running_to_inbox ? '是（需人工处理）' : '否'}</div>
              )}
              {stableModeConfig.all_new_tasks_to_pending !== undefined && (
                <div>✓ 新任务先进 pending：{stableModeConfig.all_new_tasks_to_pending ? '是' : '否'}</div>
              )}
              {stableModeConfig.protect_core_scripts !== undefined && (
                <div>✓ 核心 scripts 受保护：{stableModeConfig.protect_core_scripts ? '是' : '否'}</div>
              )}
              {stableModeConfig.default_max_tasks !== undefined && (
                <div>✓ 默认执行数量：{stableModeConfig.default_max_tasks}</div>
              )}
              {stableModeConfig.allow_max_tasks_options !== undefined && (
                <div>✓ 允许执行数量：{stableModeConfig.allow_max_tasks_options.join(' / ')}</div>
              )}
            </div>
          </div>
        )}

        {/* Model config */}
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>模型配置</div>
          <div style={{ fontSize: 12, color: '#22c55e', marginBottom: 6 }}>
            ✅ 当前使用 OpenCode 当前默认模型
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
            模型由 OpenCode 配置决定，auto 不再单独指定模型。
          </div>
        </div>

        {/* Collab dirs */}
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>协作目录</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>C:/rpg/auto/123</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>C:/rpg/auto_collab</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>当前用途：只读读取协作报告和建议任务</div>
        </div>

        {/* Version */}
        <div style={{ padding: 12, borderRadius: 8, background: '#1e293b', border: '1px solid #334155' }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>版本说明</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>v0.5.0 - 稳定模式</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>start-loop 默认禁用</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>REVIEW 不进 inbox，进入 reviews</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>新任务先进 pending</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>核心 scripts 受保护</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>当前所有 worker 操作仍为只读监控</div>
        </div>
      </div>

      {copied && (
        <div style={{ position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)', padding: '8px 16px', borderRadius: 4, background: '#1e293b', border: '1px solid #22c55e', color: '#22c55e', fontSize: 13, zIndex: 999 }}>
          ✅ {copied}
        </div>
      )}
    </div>
  )
}
const smBtn: React.CSSProperties = {
  padding: '2px 8px', borderRadius: 4, border: '1px solid #475569',
  background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 11,
}
