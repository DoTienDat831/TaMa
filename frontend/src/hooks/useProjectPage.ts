import { useMemo } from 'react'
import type { Task } from './useTasks'

export function useProjectPage(projectId: string, tasks: Task[], search: string) {
  return useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter(task =>
      task.projectId === projectId &&
      (!query ||
        task.title.toLowerCase().includes(query) ||
        (task.description ?? '').toLowerCase().includes(query)),
    )
  }, [projectId, tasks, search])
}
