import { useState, type FormEvent } from 'react'
import type { ApiProject } from '../api/client'
import type { Task, TaskFormPayload, TaskPriority } from '../hooks/useTasks'
import { useProjectMembers } from '../hooks/useProjectMembers'
import { currentLocalDateTimeInputValue, toLocalDateTimeInputValue } from '../utils/dateTime'

type Props = {
  mode: 'create' | 'edit'
  projects: ApiProject[]
  initialTask?: Task | null
  defaultProjectId?: string | null
  defaultAssigneeId?: string | null
  onClose: () => void
  onSubmit: (payload: TaskFormPayload) => boolean | Promise<boolean>
}

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
]

export default function TaskFormModal({
  mode,
  projects,
  initialTask,
  defaultProjectId = null,
  defaultAssigneeId = null,
  onClose,
  onSubmit,
}: Props) {
  const [title, setTitle] = useState(() => initialTask?.title ?? '')
  const [deadline, setDeadline] = useState(() =>
    initialTask?.dueAt ? toLocalDateTimeInputValue(initialTask.dueAt) : currentLocalDateTimeInputValue(),
  )
  const [projectId, setProjectId] = useState<string>(
    () => initialTask?.projectId ?? defaultProjectId ?? '',
  )
  const [assigneeId, setAssigneeId] = useState<string>(
    () => initialTask?.assigneeId ?? defaultAssigneeId ?? '',
  )
  const [priority, setPriority] = useState<TaskPriority>(() => initialTask?.priority ?? 'MEDIUM')
  const [description, setDescription] = useState(() => initialTask?.description ?? '')
  const [submitting, setSubmitting] = useState(false)

  const { members } = useProjectMembers(projectId || null)
  const acceptedMembers = members.filter(member => member.status === 'ACCEPTED')

  const handleProjectChange = (nextProjectId: string) => {
    setProjectId(nextProjectId)
    if (!nextProjectId) {
      setAssigneeId('')
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim() || !deadline || submitting) return
    setSubmitting(true)
    const saved = await onSubmit({
      title: title.trim(),
      deadline,
      description,
      priority,
      projectId: projectId || null,
      assigneeId: projectId && assigneeId ? assigneeId : null,
    })
    setSubmitting(false)
    if (saved) onClose()
  }

  const isEdit = mode === 'edit'

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="add-modal" onSubmit={handleSubmit} onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Close modal" onClick={onClose}>×</button>
        <h2>{isEdit ? 'Update task' : 'New task'}</h2>

        <label htmlFor="task-modal-title">Task name</label>
        <input
          id="task-modal-title"
          autoFocus
          placeholder="e.g. Prepare project update"
          value={title}
          onChange={event => setTitle(event.target.value)}
          required
        />

        <div className="modal-grid-2">
          <div className="modal-field">
            <label htmlFor="task-modal-project">Project</label>
            <select
              id="task-modal-project"
              value={projectId}
              onChange={event => handleProjectChange(event.target.value)}
            >
              <option value="">Personal</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </div>

          <div className="modal-field">
            <label htmlFor="task-modal-priority">Priority</label>
            <select
              id="task-modal-priority"
              value={priority}
              onChange={event => setPriority(event.target.value as TaskPriority)}
            >
              {PRIORITIES.map(item => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
        </div>

        {projectId && (
          <div className="modal-field">
            <label htmlFor="task-modal-assignee">Assign to</label>
            <select
              id="task-modal-assignee"
              value={assigneeId}
              onChange={event => setAssigneeId(event.target.value)}
            >
              <option value="">Unassigned</option>
              {acceptedMembers.map(member => (
                <option key={member.userId} value={member.userId}>
                  {member.fullName} ({member.email})
                </option>
              ))}
            </select>
          </div>
        )}

        <label htmlFor="task-modal-deadline">Deadline</label>
        <input
          id="task-modal-deadline"
          type="datetime-local"
          value={deadline}
          onChange={event => setDeadline(event.target.value)}
          required
        />

        <label htmlFor="task-modal-description">Description</label>
        <textarea
          id="task-modal-description"
          rows={3}
          placeholder="Add notes, links, or details (optional)"
          value={description}
          onChange={event => setDescription(event.target.value)}
        />

        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create task'} <span>→</span>
        </button>
      </form>
    </div>
  )
}
