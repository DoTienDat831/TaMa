import { useState } from 'react'
import type { ApiCalendarEvent } from '../api/client'
import type { useSchedule } from '../hooks/useSchedule'
import EventFormModal from '../components/EventFormModal'
import ConfirmDialog from '../components/ConfirmDialog'
import '../styles/schedule.css'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function SchedulePage({ schedule }: { schedule: ReturnType<typeof useSchedule> }) {
  const {
    days,
    monthDays,
    selectedDate,
    setSelectedDate,
    weekStart,
    changeWeek,
    goToToday,
    view,
    setView,
    events,
    tasks,
    hasItemsOnDate,
    addEvent,
    updateEvent,
    deleteEvent,
    error,
  } = schedule

  const [showAddEvent, setShowAddEvent] = useState(false)
  const [editingEvent, setEditingEvent] = useState<ApiCalendarEvent | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<ApiCalendarEvent | null>(null)

  const anchorDate = view === 'Month' ? selectedDate : weekStart
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(anchorDate)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const selectedLabel = selectedDate.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  return (
    <section className="page-content schedule-page">
      <div className="page-header">
        <div>
          <h1>Schedule</h1>
        </div>

        <div className="schedule-header-actions">
          <div className="schedule-controls">
            <button className={view === 'Week' ? 'chosen' : ''} onClick={() => setView('Week')}>Week</button>
            <button className={view === 'Month' ? 'chosen' : ''} onClick={() => setView('Month')}>Month</button>
          </div>
          <button className="primary-button schedule-add-btn" onClick={() => setShowAddEvent(true)}>
            ＋ Add event
          </button>
        </div>
      </div>

      <section className="panel full-agenda">
        <div className="panel-heading">
          <div>
            <h2>{monthLabel}</h2>
            <p>
              {view === 'Month'
                ? `Selected: ${selectedLabel}`
                : `Week of ${weekStart.toLocaleDateString()} – ${weekEnd.toLocaleDateString()}`}
            </p>
          </div>
          <div className="calendar-arrows">
            <button type="button" className="today-button" onClick={goToToday}>Today</button>
            <button aria-label={view === 'Month' ? 'Previous month' : 'Previous week'} onClick={() => changeWeek(-1)}>‹</button>
            <button aria-label={view === 'Month' ? 'Next month' : 'Next week'} onClick={() => changeWeek(1)}>›</button>
          </div>
        </div>

        {view === 'Week' ? (
          <div className="schedule-week">
            {days.map(day => {
              const active = day.toDateString() === selectedDate.toDateString()
              const hasItems = hasItemsOnDate(day)
              return (
                <button
                  key={day.toISOString()}
                  className={active ? 'day-active' : ''}
                  onClick={() => setSelectedDate(day)}
                >
                  <span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                  <strong>{day.getDate()}</strong>
                  {hasItems && <i className="day-dot" />}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="schedule-month">
            <div className="schedule-month-weekdays">
              {WEEKDAYS.map(day => <span key={day}>{day}</span>)}
            </div>
            <div className="schedule-month-grid">
              {monthDays.map(day => {
                const active = day.toDateString() === selectedDate.toDateString()
                const isOtherMonth = day.getMonth() !== selectedDate.getMonth()
                const hasItems = hasItemsOnDate(day)
                return (
                  <button
                    key={day.toISOString()}
                    className={`month-day ${active ? 'day-active' : ''} ${isOtherMonth ? 'other-month' : ''}`}
                    onClick={() => setSelectedDate(day)}
                  >
                    <strong>{day.getDate()}</strong>
                    {hasItems && <i className="day-dot" />}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="schedule-day-head">
          <h3>{selectedLabel}</h3>
          <span>{events.length} {events.length === 1 ? 'event' : 'events'} · {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span>
        </div>

        <div className="full-events">
          {error && <p className="api-error" role="alert">{error}</p>}
          {!error && events.length === 0 && tasks.length === 0 && (
            <div className="schedule-empty-box">
              <p>Nothing scheduled for {selectedLabel}.</p>
              <button
                type="button"
                className="notif-btn notif-btn-secondary"
                onClick={() => setShowAddEvent(true)}
              >
                ＋ Schedule an event
              </button>
            </div>
          )}
          {events.map(event => (
            <AgendaEvent
              key={event.id}
              event={event}
              onEdit={() => setEditingEvent(event)}
              onDelete={() => setDeletingEvent(event)}
            />
          ))}
          {tasks.length > 0 && <h3 className="schedule-section-title">Tasks due</h3>}
          {tasks.map(task => (
            <article className="event-card event-blue schedule-task-card" key={task.id}>
              <i />
              <div>
                <strong>{task.title}</strong>
                <span>
                  {new Date(task.dueAt!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  {' · '}{task.project}
                  {' · '}{task.done ? 'Completed' : task.isOverdue ? 'Overdue' : 'To do'}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {showAddEvent && (
        <EventFormModal
          mode="create"
          defaultDate={selectedDate}
          onClose={() => setShowAddEvent(false)}
          onSubmit={addEvent}
        />
      )}

      {editingEvent && (
        <EventFormModal
          mode="edit"
          initialEvent={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSubmit={payload => updateEvent(editingEvent.id, payload)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingEvent)}
        title="Delete event?"
        message={deletingEvent ? `Are you sure you want to delete “${deletingEvent.title}” from your schedule?` : ''}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeletingEvent(null)}
        onConfirm={async () => {
          if (deletingEvent) {
            await deleteEvent(deletingEvent.id)
          }
          setDeletingEvent(null)
        }}
      />
    </section>
  )
}

function AgendaEvent({
  event,
  onEdit,
  onDelete,
}: {
  event: ApiCalendarEvent
  onEdit: () => void
  onDelete: () => void
}) {
  const start = new Date(event.startAt)
  const end = new Date(event.endAt)
  const time = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const details = `${start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – ${end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${event.location ? ` · ${event.location}` : ''}`
  const tone = event.color && ['blue', 'violet', 'purple', 'orange', 'green'].includes(event.color) ? event.color : 'blue'
  return (
    <div className="schedule-event-row">
      <span>{time}</span>
      <article className={`event-card event-${tone}`}>
        <i />
        <div className="event-card-body">
          <strong>{event.title}</strong>
          <span>{details}{event.description ? ` · ${event.description}` : ''}</span>
        </div>
        <div className="task-row-actions">
          <button
            type="button"
            className="row-more task-edit"
            aria-label={`Edit event ${event.title}`}
            title="Edit event"
            onClick={onEdit}
          >
            ✎
          </button>
          <button
            type="button"
            className="row-more task-delete"
            aria-label={`Delete event ${event.title}`}
            title="Delete event"
            onClick={onDelete}
          >
            ×
          </button>
        </div>
      </article>
    </div>
  )
}
