import { Component, type ReactNode, type ErrorInfo } from 'react'

interface Props { children: ReactNode }
interface State { hasError: boolean; error: Error | null; errorInfo: ErrorInfo | null }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null, errorInfo: null }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo })
    console.error('[ErrorBoundary]', error, errorInfo)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '100vh', background: '#0f172a', color: '#e2e8f0', padding: 40, textAlign: 'center',
        }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>💥</div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 }}>页面出错了</h1>
          <p style={{ fontSize: 14, color: '#94a3b8', maxWidth: 400, marginBottom: 20, lineHeight: 1.6 }}>
            渲染时发生了意外错误。你可以尝试刷新页面，如果问题持续，请联系管理员。
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={this.handleReload} style={{
              padding: '8px 20px', borderRadius: 6, border: 'none',
              background: '#3b82f6', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 600,
            }}>
              🔄 刷新页面
            </button>
            <button onClick={this.handleReset} style={{
              padding: '8px 20px', borderRadius: 6, border: '1px solid #475569',
              background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: 14,
            }}>
              重试渲染
            </button>
          </div>
          {this.state.error && (
            <details style={{ marginTop: 24, maxWidth: 600, textAlign: 'left' }}>
              <summary style={{ cursor: 'pointer', color: '#64748b', fontSize: 13 }}>错误详情</summary>
              <pre style={{
                marginTop: 8, padding: 12, borderRadius: 6, background: '#1e293b',
                color: '#ef4444', fontSize: 12, whiteSpace: 'pre-wrap', overflow: 'auto', maxHeight: 300,
              }}>
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack || ''}
              </pre>
            </details>
          )}
        </div>
      )
    }
    return this.props.children
  }
}
