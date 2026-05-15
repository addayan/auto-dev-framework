import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'


export function useKeyboard(handlers: Record<string, () => void>) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const combo = `${e.ctrlKey ? 'Ctrl+' : ''}${e.key}`

      if (handlers[combo]) {
        e.preventDefault()
        handlers[combo]()
        return
      }

      if (handlers[e.key]) {
        handlers[e.key]()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])
}

export function useGlobalKeyboard() {
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        const searchInput = document.querySelector<HTMLInputElement>('input[type="text"], input[placeholder*="搜索"], input[placeholder*="search"]')
        searchInput?.focus()
        return
      }

      if (e.key === 'Escape') {
        const active = document.activeElement as HTMLElement
        if (active) active.blur()
        return
      }

      if (e.key === 'g' || e.key === 'G') {
        const handler = (e2: KeyboardEvent) => {
          window.removeEventListener('keydown', handler)
          const map: Record<string, string> = { h: '/', t: '/tasks', p: '/pending', l: '/logs', w: '/worker', r: '/' }
          const path = map[e2.key.toLowerCase()]
          if (path) { e2.preventDefault(); navigate(path) }
        }
        window.addEventListener('keydown', handler)
        setTimeout(() => window.removeEventListener('keydown', handler), 500)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
}
