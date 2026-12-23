import { useMemo, useState } from 'react'
import type { Task, TaskPriority } from './useTasks'

export type TaskTimeFilter = 'All' | 'Today' | 'Upcoming' | 'Overdue'
export type PriorityFilter = 'ALL' | TaskPriority

export function useTasksPage(tasks: Task[], search: string) {
  const [filter, setFilter] = useState<TaskTimeFilter>('All')
  const [projectFilter, setProjectFilter] = useState<string>('ALL')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL')

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter(task => {
      const matchesSearch = !query ||
        task.title.toLowerCase().includes(query) ||
        (task.description ?? '').toLowerCase().includes(query) ||
        task.project.toLowerCase().includes(query)

      const matchesTime =
        filter === 'All' ||
        (filter === 'Today' && task.dueToday) ||
        (filter === 'Upcoming' && task.isUpcoming) ||
        (filter === 'Overdue' && task.isOverdue)

      const matchesProject =
        projectFilter === 'ALL' ||
        (projectFilter === 'PERSONAL' && task.projectId === null) ||
        task.projectId === projectFilter

      const matchesPriority =
        priorityFilter === 'ALL' || task.priority === priorityFilter

      return matchesSearch && matchesTime && matchesProject && matchesPriority
    })
  }, [tasks, search, filter, projectFilter, priorityFilter])

  return {
    filter,
    setFilter,
    projectFilter,
    setProjectFilter,
    priorityFilter,
    setPriorityFilter,
    visibleTasks,
  }
}
