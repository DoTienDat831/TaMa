import { useState } from 'react'
import type { ApiProject } from '../api/client'
import type { Task, TaskFormPayload } from '../hooks/useTasks'
import TaskList from '../components/TaskList'
import TaskFormModal from '../components/TaskFormModal'
import { useTasksPage, type PriorityFilter } from '../hooks/useTasksPage'
import '../styles/tasks.css'

type Props = {
  tasks: Task[]
  projects: ApiProject[]
  search: string
  compact?: boolean
  onToggleTask: (id: string) => void
  onDeleteTask: (id: string) => void | Promise<void>
  onEditTask: (id: string, payload: TaskFormPayload) => boolean | Promise<boolean>
  onAddTask: () => void
}

export default function TasksPage({
  tasks,
  projects,
  search,
  compact = false,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  onAddTask,
}: Props) {
  const {
    filter,
    setFilter,
    projectFilter,
    setProjectFilter,
    priorityFilter,
    setPriorityFilter,
    visibleTasks,
  } = useTasksPage(tasks, search)
  const [editingTask, setEditingTask] = useState<Task | null>(null)

  const overdueCount = tasks.filter(task => task.isOverdue).length
  const todayCount = tasks.filter(task => task.dueToday).length
  const upcomingCount = tasks.filter(task => task.isUpcoming).length

  return (
    <section className="page-content tasks-page">
      <div className="page-header">
        <div>
          <h1>Tasks</h1>
        </div>

        <button className="primary-button" onClick={onAddTask}>
          ＋ Add task
        </button>
      </div>

      <div className="task-summary">
        <div>
          <strong>{tasks.filter((task) => !task.done).length}</strong>
          <span>To do</span>
        </div>

        <div>
          <strong>{tasks.filter((task) => task.done).length}</strong>
          <span>Completed</span>
        </div>

        <div>
          <strong>{overdueCount}</strong>
          <span>Overdue</span>
        </div>

        <div>
          <strong>{tasks.length}</strong>
          <span>Total tasks</span>
        </div>
      </div>

      <section className="panel task-page-list">
        <div className="panel-heading">
          <div>
            <h2>{filter === 'All' ? 'All tasks' : `${filter} tasks`}</h2>
            <p>{visibleTasks.length} tasks in your list</p>
          </div>

          <div className="filter-selects">
            <select
              className="calendar-switch filter-select"
              aria-label="Filter by project"
              value={projectFilter}
              onChange={event => setProjectFilter(event.target.value)}
            >
              <option value="ALL">All projects</option>
              <option value="PERSONAL">Personal</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>

            <select
              className="calendar-switch filter-select"
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={event => setPriorityFilter(event.target.value as PriorityFilter)}
            >
              <option value="ALL">All priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        <div className="task-tabs page-task-tabs">
          <button
            className={filter === 'All' ? 'selected' : ''}
            onClick={() => setFilter('All')}
          >
            All tasks <span>{tasks.length}</span>
          </button>

          <button
            className={filter === 'Today' ? 'selected' : ''}
            onClick={() => setFilter('Today')}
          >
            Today <span>{todayCount}</span>
          </button>

          <button
            className={filter === 'Upcoming' ? 'selected' : ''}
            onClick={() => setFilter('Upcoming')}
          >
            Upcoming <span>{upcomingCount}</span>
          </button>

          <button
            className={filter === 'Overdue' ? 'selected' : ''}
            onClick={() => setFilter('Overdue')}
          >
            Overdue {overdueCount > 0 && <span className="overdue-count">{overdueCount}</span>}
          </button>
        </div>

        <TaskList
          tasks={visibleTasks}
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
          onEdit={setEditingTask}
          search={search}
          compact={compact}
        />
      </section>

      {editingTask && (
        <TaskFormModal
          mode="edit"
          projects={projects}
          initialTask={editingTask}
          onClose={() => setEditingTask(null)}
          onSubmit={payload => onEditTask(editingTask.id, payload)}
        />
      )}
    </section>
  )
}
