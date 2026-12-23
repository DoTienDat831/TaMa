import { useState, type FormEvent } from 'react'
import type { ApiCalendarEvent } from '../api/client'
import type { CalendarEventPayload } from '../hooks/useSchedule'
import { addHoursLocalDateTimeInputValue, toLocalDateTimeInputValue } from '../utils/dateTime'

type Props = {
  mode: 'create' | 'edit'
  initialEvent?: ApiCalendarEvent | null
  defaultDate?: Date
  onClose: () => void
  onSubmit: (payload: CalendarEventPayload) => boolean | Promise<boolean>
}

const EVENT_COLORS: { value: string; label: string }[] = [
  { value: 'blue', label: 'Blue' },
  { value: 'violet', label: 'Violet' },
  { value: 'purple', label: 'Purple' },
  { value: 'orange', label: 'Orange' },
  { value: 'green', label: 'Green' },
]

function buildDefaultStart(defaultDate?: Date): Date {
  const base = defaultDate ? new Date(defaultDate) : new Date()
  const now = new Date()
  base.setHours(now.getHours() + 1, 0, 0, 0)
  return base
}

export default function EventFormModal({
  mode,
  initialEvent,
  defaultDate,
  onClose,
  onSubmit,
}: Props) {
  const [title, setTitle] = useState(() => initialEvent?.title ?? '')
  const [startAt, setStartAt] = useState(() =>
    initialEvent ? toLocalDateTimeInputValue(initialEvent.startAt) : toLocalDateTimeInputValue(buildDefaultStart(defaultDate)),
  )
  const [endAt, setEndAt] = useState(() =>
    initialEvent ? toLocalDateTimeInputValue(initialEvent.endAt) : addHoursLocalDateTimeInputValue(buildDefaultStart(defaultDate), 1),
  )
  const [location, setLocation] = useState(() => initialEvent?.location ?? '')
  const [color, setColor] = useState(() => initialEvent?.color ?? 'blue')
  const [description, setDescription] = useState(() => initialEvent?.description ?? '')
  const [validationError, setValidationError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim() || !startAt || !endAt || submitting) return
    const startDate = new Date(startAt)
    const endDate = new Date(endAt)
    if (endDate.getTime() <= startDate.getTime()) {
      setValidationError('End time must be after start time.')
      return
    }
    setValidationError('')
    setSubmitting(true)
    const saved = await onSubmit({
      title: title.trim(),
      description: description.trim(),
      startAt: startDate.toISOString(),
      endAt: endDate.toISOString(),
      location: location.trim(),
      color,
    })
    setSubmitting(false)
    if (saved) onClose()
  }

  const isEdit = mode === 'edit'

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="add-modal" onSubmit={handleSubmit} onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Close modal" onClick={onClose}>×</button>
        <h2>{isEdit ? 'Update event' : 'New event'}</h2>

        <label htmlFor="event-modal-title">Event title</label>
        <input
          id="event-modal-title"
          autoFocus
          placeholder="e.g. Sprint planning"
          value={title}
          onChange={event => setTitle(event.target.value)}
          required
        />

        <div className="modal-grid-2">
          <div className="modal-field">
            <label htmlFor="event-modal-start">Starts</label>
            <input
              id="event-modal-start"
              type="datetime-local"
              value={startAt}
              onChange={event => setStartAt(event.target.value)}
              required
            />
          </div>

          <div className="modal-field">
            <label htmlFor="event-modal-end">Ends</label>
            <input
              id="event-modal-end"
              type="datetime-local"
              value={endAt}
              onChange={event => setEndAt(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="modal-grid-2">
          <div className="modal-field">
            <label htmlFor="event-modal-location">Location</label>
            <input
              id="event-modal-location"
              placeholder="e.g. Room B or Meet link"
              value={location}
              onChange={event => setLocation(event.target.value)}
            />
          </div>

          <div className="modal-field">
            <label htmlFor="event-modal-color">Color</label>
            <select
              id="event-modal-color"
              value={color}
              onChange={event => setColor(event.target.value)}
            >
              {EVENT_COLORS.map(item => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
        </div>

        <label htmlFor="event-modal-description">Description</label>
        <textarea
          id="event-modal-description"
          rows={3}
          placeholder="Agenda or notes (optional)"
          value={description}
          onChange={event => setDescription(event.target.value)}
        />

        {validationError && <p className="form-error" role="alert">{validationError}</p>}

        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create event'} <span>→</span>
        </button>
      </form>
    </div>
  )
}
