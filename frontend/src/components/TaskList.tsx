import { useState } from 'react'
import type { Task } from '../hooks/useTasks'
import { getUserInitials } from '../utils/dateTime'
import ConfirmDialog from './ConfirmDialog'

type Props = {
  tasks: Task[]
  onToggle: (id: string) => void
  onDelete?: (id: string) => void | Promise<void>
  onEdit?: (task: Task) => void
  onViewAll?: () => void
  search?: string
  compact?: boolean
}

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
}

export default function TaskList({
  tasks,
  onToggle,
  onDelete,
  onEdit,
  onViewAll,
  search = '',
  compact = false,
}: Props) {
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)

  return (
    <>
      <div className={`task-list ${compact ? 'is-compact' : ''}`}>
        {tasks.map((task) => {
          const isDone = task.done
          const isDueToday = task.dueToday
          const isOverdue = task.isOverdue

          return (
            <div
              key={task.id}
              className={`task-row ${isDone ? 'task-done' : ''}`}
            >
              <button
                className={`task-check ${isDone ? 'checked' : ''}`}
                aria-label={isDone ? 'Mark incomplete' : 'Mark complete'}
                onClick={() => onToggle(task.id)}
              >
                {isDone && '✓'}
              </button>

              <div className="task-copy">
                <div className="task-title-line">
                  <strong>{task.title}</strong>
                  <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>
                    {PRIORITY_LABELS[task.priority]}
                  </span>
                </div>

                {!compact && task.description && (
                  <p className="task-description">{task.description}</p>
                )}

                <span className="task-meta-line">
                  <span className="task-project-tag">
                    <i className={`project-dot ${task.color}`} />
                    {task.project}
                  </span>
                  {task.assigneeName && (
                    <span className="task-assignee-chip" title={`Assigned to ${task.assigneeName}`}>
                      <span className="assignee-mini-avatar">{getUserInitials(task.assigneeName)}</span>
                      {task.assigneeName}
                    </span>
                  )}
                </span>
              </div>

              <span
                className={`due-pill ${isOverdue ? 'due-overdue' : isDueToday ? 'due-today' : ''}`}
              >
                {isOverdue ? '!' : isDueToday ? '◷' : '○'}
                &nbsp;
                {task.due}
              </span>

              {(onEdit || onDelete) && (
                <div className="task-row-actions">
                  {onEdit && (
                    <button
                      className="row-more task-edit"
                      aria-label={`Edit task ${task.title}`}
                      title="Edit task"
                      onClick={() => onEdit(task)}
                    >
                      ✎
                    </button>
                  )}
                  {onDelete && (
                    <button
                      className="row-more task-delete"
                      aria-label={`Delete task ${task.title}`}
                      title="Delete task"
                      onClick={() => setDeletingTask(task)}
                    >
                      ×
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {tasks.length === 0 && (
          <div className="empty-tasks">
            {search
              ? `No tasks match “${search}”.`
              : 'No tasks match the current filter.'}
          </div>
        )}
      </div>

      {onViewAll && (
        <button className="view-all" onClick={onViewAll}>
          View all tasks
          <span>→</span>
        </button>
      )}

      <ConfirmDialog
        open={Boolean(deletingTask)}
        title="Delete task?"
        message={deletingTask ? `Are you sure you want to delete “${deletingTask.title}”? This action cannot be undone.` : ''}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeletingTask(null)}
        onConfirm={async () => {
          if (deletingTask && onDelete) {
            await onDelete(deletingTask.id)
          }
          setDeletingTask(null)
        }}
      />
    </>
  )
}
