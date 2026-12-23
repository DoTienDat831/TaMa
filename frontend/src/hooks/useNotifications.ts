import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet, apiPatch, type ApiNotification } from '../api/client'

export function useNotifications(currentUserId: string | null) {
  const [notifications, setNotifications] = useState<ApiNotification[]>([])

  const reload = useCallback(async () => {
    if (!currentUserId) return
    try {
      const rows = await apiGet<ApiNotification[]>('/notifications')
      setNotifications(rows)
    } catch { /* Ignore transient polling errors. */ }
  }, [currentUserId])

  useEffect(() => {
    if (!currentUserId) return
    let active = true
    const fetchNotifications = () => {
      void apiGet<ApiNotification[]>('/notifications')
        .then(rows => {
          if (active) setNotifications(rows)
        })
        .catch(() => undefined)
    }
    fetchNotifications()
    const timer = window.setInterval(fetchNotifications, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [currentUserId])

  const markRead = useCallback(async (id: string) => {
    const nowIso = new Date().toISOString()
    setNotifications(current =>
      current.map(item => (item.id === id && !item.readAt ? { ...item, readAt: nowIso } : item)),
    )
    try {
      await apiPatch(`/notifications/${id}/read`)
    } catch { /* Best-effort read receipt. */ }
  }, [])

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString()
    setNotifications(current =>
      current.map(item => (item.readAt ? item : { ...item, readAt: nowIso })),
    )
    try {
      await apiPatch('/notifications/read-all')
    } catch { /* Best-effort read receipt. */ }
  }, [])

  const activeNotifications = useMemo(
    () => (currentUserId ? notifications : []),
    [currentUserId, notifications],
  )

  const unreadCount = useMemo(
    () => activeNotifications.filter(item => !item.readAt).length,
    [activeNotifications],
  )

  return {
    notifications: activeNotifications,
    unreadCount,
    markRead,
    markAllRead,
    reload,
  }
}
