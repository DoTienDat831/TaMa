import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, type ApiProject, type ApiTask } from '../api/client'

export type TaskPriority = ApiTask['priority']

export type Task = {
  id: string
  title: string
  description: string | null
  projectId: string | null
  project: string
  assigneeId: string | null
  assigneeName: string | null
  priority: TaskPriority
  due: string
  dueAt: string | null
  dueToday: boolean
  isOverdue: boolean
  isUpcoming: boolean
  color: string
  done: boolean
}

export type TaskFormPayload = {
  title: string
  deadline: string
  description: string
  priority: TaskPriority
  projectId: string | null
  assigneeId: string | null
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function toTask(task: ApiTask): Task {
  const dueDate = task.dueAt ? new Date(task.dueAt) : null
  const now = new Date()
  const todayStart = startOfLocalDay(now)
  const dueDayStart = dueDate ? startOfLocalDay(dueDate) : null
  const done = task.status === 'DONE'
  const dueToday = dueDayStart !== null && dueDayStart === todayStart
  const isOverdue = !done && dueDate !== null && dueDate.getTime() < now.getTime()
  const isUpcoming = dueDayStart !== null && dueDayStart > todayStart

  const due = dueDate
    ? new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(dueDate)
    : 'No deadline'

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    projectId: task.projectId,
    project: task.projectName ?? 'Personal',
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    priority: task.priority ?? 'MEDIUM',
    due,
    dueAt: task.dueAt,
    dueToday,
    isOverdue,
    isUpcoming,
    color: task.color || 'blue',
    done,
  }
}

export function useTasks(userId: string | null, workspaceId: string | null) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<ApiProject[]>([])
  const [search, setSearch] = useState('')
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    if (!workspaceId) return
    try {
      const [taskRows, projectRows] = await Promise.all([
        apiGet<ApiTask[]>(`/tasks?workspaceId=${workspaceId}`),
        apiGet<ApiProject[]>(`/projects?workspaceId=${workspaceId}`),
      ])
      setTasks(taskRows.map(toTask))
      setProjects(projectRows)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load workspace data')
    } finally {
      setLoadedWorkspaceId(workspaceId)
    }
  }, [workspaceId])

  useEffect(() => {
    if (!workspaceId) return
    let active = true
    void Promise.all([
      apiGet<ApiTask[]>(`/tasks?workspaceId=${workspaceId}`),
      apiGet<ApiProject[]>(`/projects?workspaceId=${workspaceId}`),
    ])
      .then(([taskRows, projectRows]) => {
        if (!active) return
        setTasks(taskRows.map(toTask))
        setProjects(projectRows)
        setError('')
      })
      .catch(cause => {
        if (!active) return
        setError(cause instanceof Error ? cause.message : 'Unable to load workspace data')
      })
      .finally(() => {
        if (active) setLoadedWorkspaceId(workspaceId)
      })
    return () => { active = false }
  }, [workspaceId, userId])

  const activeTasks = useMemo(() => (workspaceId ? tasks : []), [workspaceId, tasks])
  const activeProjects = useMemo(() => (workspaceId ? projects : []), [workspaceId, projects])
  const loading = Boolean(workspaceId && loadedWorkspaceId !== workspaceId)

  const filteredTasks = useMemo(
    () => activeTasks.filter(task =>
      task.title.toLowerCase().includes(search.toLowerCase()) ||
      (task.description ?? '').toLowerCase().includes(search.toLowerCase()) ||
      task.project.toLowerCase().includes(search.toLowerCase())
    ),
    [activeTasks, search],
  )
  const completedCount = activeTasks.filter(task => task.done).length

  const addTask = async (payload: TaskFormPayload) => {
    if (!payload.title.trim() || !payload.deadline || !userId || !workspaceId) return false
    try {
      const saved = await apiPost<ApiTask>('/tasks', {
        title: payload.title.trim(),
        description: payload.description.trim() || null,
        workspaceId,
        projectId: payload.projectId,
        assigneeId: payload.assigneeId,
        createdByUserId: userId,
        dueAt: new Date(payload.deadline).toISOString(),
        priority: payload.priority,
        color: 'blue',
      })
      setTasks(current => [toTask(saved), ...current])
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create task')
      return false
    }
  }

  const addProject = async (name: string) => {
    if (!name.trim() || !userId || !workspaceId) return
    try {
      const project = await apiPost<ApiProject>('/projects', {
        name: name.trim(),
        workspaceId,
        createdByUserId: userId,
        color: 'blue',
      })
      setProjects(current => [...current.filter(p => p.id !== project.id), project].sort((left, right) => left.name.localeCompare(right.name)))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create project')
    }
  }

  const updateProjectStatus = async (projectId: string, status: ApiProject['status']) => {
    try {
      const updated = await apiPut<ApiProject>(`/projects/${projectId}`, { status })
      setProjects(current => current.map(p => (p.id === projectId ? updated : p)))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update project status')
      return false
    }
  }

  const deleteProject = async (projectId: string) => {
    try {
      await apiDelete(`/projects/${projectId}`)
      setProjects(current => current.filter(p => p.id !== projectId))
      setTasks(current => current.filter(t => t.projectId !== projectId))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete project')
      return false
    }
  }

  const toggleTask = async (id: string) => {
    const current = tasks.find(task => task.id === id)
    if (!current) return
    const status = current.done ? 'TODO' : 'DONE'
    try {
      const saved = await apiPatch<ApiTask>(`/tasks/${id}/status?status=${status}`)
      setTasks(rows => rows.map(task => task.id === id ? toTask(saved) : task))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update task')
    }
  }

  const deleteTask = async (id: string) => {
    try {
      await apiDelete(`/tasks/${id}`)
      setTasks(rows => rows.filter(task => task.id !== id))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete task')
    }
  }

  const updateTask = async (id: string, payload: TaskFormPayload) => {
    if (!payload.title.trim() || !payload.deadline) return false
    try {
      const saved = await apiPut<ApiTask>(`/tasks/${id}`, {
        title: payload.title.trim(),
        description: payload.description.trim(),
        dueAt: new Date(payload.deadline).toISOString(),
        priority: payload.priority,
        projectId: payload.projectId,
        clearProject: payload.projectId === null,
        assigneeId: payload.assigneeId,
        clearAssignee: payload.assigneeId === null,
      })
      setTasks(rows => rows.map(task => task.id === id ? toTask(saved) : task))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update task')
      return false
    }
  }

  return {
    tasks: activeTasks,
    projects: activeProjects,
    filteredTasks,
    search,
    setSearch,
    completedCount,
    addTask,
    addProject,
    updateProjectStatus,
    deleteProject,
    toggleTask,
    deleteTask,
    updateTask,
    loading,
    error,
    reload: loadData,
  }
}
