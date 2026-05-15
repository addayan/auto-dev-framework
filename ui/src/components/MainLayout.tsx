import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { APP_VERSION } from '../version'

const navItems = [
  { path: '/', label: '首页', icon: '🏠' },
  { path: '/projects', label: '项目', icon: '📁' },
  { path: '/tasks', label: '任务', icon: '📋' },
  { path: '/pending', label: '待确认', icon: '⏳' },
  { path: '/drafts', label: '候选任务', icon: '📝' },
  { path: '/logs', label: '日志', icon: '📜' },
  { path: '/ui-editor', label: 'UI编辑器', icon: '🎨' },
  { path: '/search', label: '搜索', icon: '🔍' },
  { path: '/batch-plan', label: '批次计划', icon: '📋' },
  { path: '/collab-reports', label: '协作报告', icon: '📊' },
  { path: '/worker', label: 'Worker', icon: '⚙️' },
  { path: '/settings', label: '设置', icon: '⚙️' },
]

interface Props { children: ReactNode }

const LS_THEME_KEY = 'autodev-theme'

function getInitialTheme(): string {
  try { return localStorage.getItem(LS_THEME_KEY) || 'dark' } catch { return 'dark' }
}

export default function MainLayout({ children }: Props) {
  const [theme, setTheme] = useState(getInitialTheme)
  const [pageTitle, setPageTitle] = useState('首页')
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const handler = (e: Event) => setPageTitle((e as CustomEvent).detail)
    window.addEventListener('autodev-page-title', handler)
    return () => window.removeEventListener('autodev-page-title', handler)
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try { localStorage.setItem(LS_THEME_KEY, next) } catch { /* ignore */ }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-base)', color: 'var(--text-secondary)' }}>
      <nav style={{
        width: 180, background: 'var(--bg-surface)', borderRight: '1px solid var(--border-color)',
        display: 'flex', flexDirection: 'column', paddingTop: 16, flexShrink: 0,
      }}>
        <div style={{ padding: '0 16px 16px', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)' }}>
          AutoDev Studio
        </div>
        <div style={{ flex: 1, padding: '8px 0' }}>
          {navItems.map(item => {
            const active = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path))
            return (
              <div key={item.path} onClick={() => navigate(item.path)}
                style={{
                  padding: '10px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                  fontSize: 14, color: active ? '#3b82f6' : 'var(--text-muted)',
                  background: active ? 'var(--bg-elevated)' : 'transparent',
                  borderLeft: active ? '3px solid #3b82f6' : '3px solid transparent',
                }}
              >
                <span>{item.icon}</span><span>{item.label}</span>
              </div>
            )
          })}
        </div>
        <div style={{ padding: 12, fontSize: 11, color: 'var(--text-dim)', borderTop: '1px solid var(--border-color)' }}>v{APP_VERSION}</div>
      </nav>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <header style={{
          height: 48, display: 'flex', alignItems: 'center', gap: 16,
          padding: '0 16px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', flexShrink: 0,
        }}>
          <span style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>{pageTitle}</span>
          <span style={{ color: 'var(--text-dim)', fontSize: 13 }}>当前项目：深宫惊鸿</span>
          <span style={{ color: '#eab308', fontSize: 13 }}>● 未连接</span>
          <div style={{ flex: 1 }} />
          <button onClick={toggleTheme} style={headerBtn} title="切换主题">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button onClick={() => window.location.reload()} style={headerBtn}>🔄 刷新</button>
        </header>
        <main style={{ flex: 1, overflow: 'auto', padding: 20 }}>{children}</main>
      </div>
    </div>
  )
}

const headerBtn: React.CSSProperties = {
  padding: '4px 10px', borderRadius: 4, border: '1px solid var(--border-light)',
  background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12,
}
