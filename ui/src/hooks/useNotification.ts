import { useCallback, useEffect, useRef } from 'react'

const LS_KEY = 'autodev-notifications-enabled'

export function useNotification() {
  const enabledRef = useRef(true)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_KEY)
      enabledRef.current = saved !== 'false'
    } catch { /* ignore */ }
  }, [])

  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) return 'unsupported'
    if (Notification.permission === 'granted') return 'granted'
    if (Notification.permission === 'denied') return 'denied'
    const result = await Notification.requestPermission()
    return result
  }, [])

  const notify = useCallback((title: string, body?: string) => {
    if (!enabledRef.current) return
    if (!('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    if (document.visibilityState === 'visible') return
    try {
      new Notification(title, { body, icon: undefined })
    } catch { /* silent fail */ }
  }, [])

  const setEnabled = useCallback((val: boolean) => {
    enabledRef.current = val
    try { localStorage.setItem(LS_KEY, String(val)) } catch { /* ignore */ }
  }, [])

  const getPermissionStatus = useCallback(() => {
    if (!('Notification' in window)) return 'unsupported'
    return Notification.permission
  }, [])

  return { requestPermission, notify, setEnabled, getPermissionStatus }
}
