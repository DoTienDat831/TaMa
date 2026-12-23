import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut, type ApiCalendarEvent } from '../api/client'
import type { Task } from './useTasks'

export type CalendarEventPayload = {
  title: string
  description: string
  startAt: string
  endAt: string
  location: string
  color: string
}

function sundayOfWeek(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start
}

function buildMonthGrid(anchorDate: Date): Date[] {
  const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const gridStart = sundayOfWeek(firstOfMonth)
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart)
    day.setDate(gridStart.getDate() + index)
    return day
  })
}

export function useSchedule(userId: string | null, workspaceId: string | null, allTasks: Task[]) {
  const [weekStart, setWeekStart] = useState(() => sundayOfWeek(new Date()))
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [view, setView] = useState<'Week' | 'Month'>('Week')
  const [events, setEvents] = useState<ApiCalendarEvent[]>([])
  const [error, setError] = useState('')

  const monthDays = useMemo(() => buildMonthGrid(selectedDate), [selectedDate])

  const rangeBounds = useMemo(() => {
    if (view === 'Month') {
      const from = new Date(monthDays[0])
      const to = new Date(monthDays[monthDays.length - 1])
      to.setDate(to.getDate() + 1)
      return { from, to }
    }
    const from = new Date(weekStart)
    const to = new Date(weekStart)
    to.setDate(to.getDate() + 7)
    return { from, to }
  }, [view, weekStart, monthDays])

  const reload = useCallback(async () => {
    if (!workspaceId) return
    const query = new URLSearchParams({
      workspaceId,
      from: rangeBounds.from.toISOString(),
      to: rangeBounds.to.toISOString(),
    })
    try {
      const eventRows = await apiGet<ApiCalendarEvent[]>(`/events?${query}`)
      setEvents(eventRows)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load schedule')
    }
  }, [workspaceId, rangeBounds])

  useEffect(() => {
    if (!workspaceId) return
    let active = true
    const query = new URLSearchParams({
      workspaceId,
      from: rangeBounds.from.toISOString(),
      to: rangeBounds.to.toISOString(),
    })
    void apiGet<ApiCalendarEvent[]>(`/events?${query}`)
      .then(eventRows => {
        if (active) {
          setEvents(eventRows)
          setError('')
        }
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load schedule')
      })
    return () => { active = false }
  }, [workspaceId, rangeBounds])

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart)
    date.setDate(date.getDate() + index)
    return date
  }), [weekStart])

  const selectDate = (date: Date) => {
    setSelectedDate(date)
    setWeekStart(sundayOfWeek(date))
  }

  const changePeriod = (amount: number) => {
    if (view === 'Month') {
      const next = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + amount, 1)
      setSelectedDate(next)
      setWeekStart(sundayOfWeek(next))
      return
    }
    const nextWeek = new Date(weekStart)
    nextWeek.setDate(nextWeek.getDate() + 7 * amount)
    const nextSelected = new Date(selectedDate)
    nextSelected.setDate(nextSelected.getDate() + 7 * amount)
    setWeekStart(nextWeek)
    setSelectedDate(nextSelected)
  }

  const goToToday = () => {
    const today = new Date()
    setSelectedDate(today)
    setWeekStart(sundayOfWeek(today))
  }

  const addEvent = async (payload: CalendarEventPayload) => {
    if (!workspaceId || !userId) return false
    try {
      await apiPost<ApiCalendarEvent>('/events', {
        workspaceId,
        createdByUserId: userId,
        title: payload.title,
        description: payload.description || null,
        startAt: payload.startAt,
        endAt: payload.endAt,
        location: payload.location || null,
        color: payload.color,
      })
      await reload()
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create event')
      return false
    }
  }

  const updateEvent = async (id: string, payload: CalendarEventPayload) => {
    if (!workspaceId || !userId) return false
    try {
      await apiPut<ApiCalendarEvent>(`/events/${id}`, {
        workspaceId,
        createdByUserId: userId,
        title: payload.title,
        description: payload.description || null,
        startAt: payload.startAt,
        endAt: payload.endAt,
        location: payload.location || null,
        color: payload.color,
      })
      await reload()
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update event')
      return false
    }
  }

  const deleteEvent = async (id: string) => {
    try {
      await apiDelete(`/events/${id}`)
      setEvents(current => current.filter(event => event.id !== id))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete event')
    }
  }

  const activeEvents = workspaceId ? events : []

  const selectedEvents = activeEvents.filter(
    event => new Date(event.startAt).toDateString() === selectedDate.toDateString(),
  )
  const selectedTasks = allTasks.filter(
    task => task.dueAt && new Date(task.dueAt).toDateString() === selectedDate.toDateString(),
  )

  const hasItemsOnDate = (date: Date) => {
    const key = date.toDateString()
    return (
      activeEvents.some(event => new Date(event.startAt).toDateString() === key) ||
      allTasks.some(task => task.dueAt && new Date(task.dueAt).toDateString() === key)
    )
  }

  return {
    days,
    monthDays,
    selectedDate,
    setSelectedDate: selectDate,
    weekStart,
    changeWeek: changePeriod,
    goToToday,
    view,
    setView,
    events: selectedEvents,
    tasks: selectedTasks,
    hasItemsOnDate,
    addEvent,
    updateEvent,
    deleteEvent,
    error,
    reload,
  }
}
