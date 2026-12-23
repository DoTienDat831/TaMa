import { useMemo, useState, type ReactNode } from 'react'
import { CalendarDays, Check, ChartColumn, LayoutDashboard } from 'lucide-react'
import type { ApiCalendarEvent, ApiProject } from '../api/client'
import type { DashboardSummary } from '../hooks/useDashboardSummary'
import type { useSchedule } from '../hooks/useSchedule'
import type { Task, TaskFormPayload } from '../hooks/useTasks'
import type { PriorityFilter, TaskTimeFilter } from '../hooks/useTasksPage'
import TaskList from '../components/TaskList'
import TaskFormModal from '../components/TaskFormModal'
import '../styles/dashboard.css'

type Props = {
  tasks: Task[]
  filteredTasks: Task[]
  projects: ApiProject[]
  completedCount: number
  summary: DashboardSummary | null
  schedule: ReturnType<typeof useSchedule>
  search: string
  userName: string
  compact?: boolean
  onToggleTask: (id: string) => void
  onDeleteTask: (id: string) => void | Promise<void>
  onEditTask: (id: string, payload: TaskFormPayload) => boolean | Promise<boolean>
  onAddTask: () => void
  onViewTasks: () => void
  onViewSchedule: () => void
}

export default function DashboardPage({
  tasks,
  filteredTasks,
  projects,
  completedCount,
  summary,
  schedule,
  search,
  userName,
  compact = false,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  onAddTask,
  onViewTasks,
  onViewSchedule,
}: Props) {
  const [tab, setTab] = useState<TaskTimeFilter>('All')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [todayLabel] = useState(() =>
    new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).toUpperCase(),
  )

  const totalTasks = summary?.totalTasks ?? tasks.length
  const doneTasks = summary?.completedTasks ?? completedCount
  const upcomingTasks = summary?.tasksDueInRange ?? tasks.filter(task => !task.done && task.isUpcoming).length
  const todayCount = tasks.filter(task => task.dueToday).length
  const upcomingCount = tasks.filter(task => task.isUpcoming).length
  const overdueCount = tasks.filter(task => task.isOverdue).length

  const visibleTasks = useMemo(() => {
    return filteredTasks.filter(task => {
      const matchesTab =
        tab === 'All' ||
        (tab === 'Today' && task.dueToday) ||
        (tab === 'Upcoming' && task.isUpcoming) ||
        (tab === 'Overdue' && task.isOverdue)
      const matchesPriority = priorityFilter === 'ALL' || task.priority === priorityFilter
      return matchesTab && matchesPriority
    })
  }, [filteredTasks, tab, priorityFilter])

  const cyclePriorityFilter = () => {
    const order: PriorityFilter[] = ['ALL', 'URGENT', 'HIGH', 'MEDIUM', 'LOW']
    const nextIndex = (order.indexOf(priorityFilter) + 1) % order.length
    setPriorityFilter(order[nextIndex])
  }

  return (
    <div className="dashboard-content">
      <div className="welcome-row">
        <div>
          <div className="date-line">{todayLabel}<span>☀</span></div>
          <h1>Good morning, {userName.split(' ')[0] || 'there'}<span className="wave">✦</span></h1>
          <p>Here's what's happening with your work today.</p>
        </div>
        <button className="primary-button" onClick={onAddTask}>＋ Add task</button>
      </div>

      <section className="stat-grid">
        <StatCard title="MY TASKS" value={totalTasks} note="In this workspace" tone="blue" icon={<LayoutDashboard />} />
        <StatCard title="COMPLETED" value={doneTasks} note="Tasks marked complete" tone="green" icon={<Check />} />
        <StatCard title="UPCOMING" value={upcomingTasks} suffix="tasks" note="Due in the next 7 days" tone="purple" icon={<ChartColumn />} />
        <StatCard title="SCHEDULED" value={schedule.events.length} suffix="events" note="On the selected day" tone="amber" icon={<CalendarDays />} />
      </section>

      <div className="content-grid">
        <section className="panel task-panel">
          <div className="panel-heading">
            <div>
              <h2>My tasks</h2>
              <p>You have <strong>{tasks.filter(task => !task.done).length} tasks</strong> to complete</p>
            </div>
            <button
              className="more-button"
              aria-label="Open all tasks"
              title="Open all tasks"
              onClick={onViewTasks}
            >
              ···
            </button>
          </div>
          <div className="task-tabs">
            <button className={tab === 'All' ? 'selected' : ''} onClick={() => setTab('All')}>
              All tasks <span>{tasks.length}</span>
            </button>
            <button className={tab === 'Today' ? 'selected' : ''} onClick={() => setTab('Today')}>
              Today <span>{todayCount}</span>
            </button>
            <button className={tab === 'Upcoming' ? 'selected' : ''} onClick={() => setTab('Upcoming')}>
              Upcoming <span>{upcomingCount}</span>
            </button>
            <button className={tab === 'Overdue' ? 'selected' : ''} onClick={() => setTab('Overdue')}>
              Overdue {overdueCount > 0 && <span className="overdue-count">{overdueCount}</span>}
            </button>
            <button
              className={`filter-button ${priorityFilter !== 'ALL' ? 'is-filtered' : ''}`}
              onClick={cyclePriorityFilter}
              title="Cycle priority filter"
            >
              ☷ <span>{priorityFilter === 'ALL' ? 'Filter' : priorityFilter}</span>
            </button>
          </div>
          <TaskList
            tasks={visibleTasks}
            onToggle={onToggleTask}
            onDelete={onDeleteTask}
            onEdit={setEditingTask}
            onViewAll={onViewTasks}
            search={search}
            compact={compact}
          />
        </section>
        <AgendaCard schedule={schedule} onViewSchedule={onViewSchedule} />
      </div>

      <footer className="dashboard-footer">
        <span>Made for focused work <b>✦</b></span>
        <span>Tama Workspace</span>
      </footer>

      {editingTask && (
        <TaskFormModal
          mode="edit"
          projects={projects}
          initialTask={editingTask}
          onClose={() => setEditingTask(null)}
          onSubmit={payload => onEditTask(editingTask.id, payload)}
        />
      )}
    </div>
  )
}

function StatCard({ title, value, suffix, note, tone, icon }: {
  title: string
  value: number
  suffix?: string
  note: string
  tone: 'blue' | 'green' | 'purple' | 'amber'
  icon: ReactNode
}) {
  return (
    <article className="stat-card">
      <div className="stat-title">{title}<span className={`stat-icon ${tone}-soft`}>{icon}</span></div>
      <div className="stat-value">{value}{suffix && <span className="stat-unit"> {suffix}</span>}</div>
      <div className="stat-note">{note}</div>
    </article>
  )
}

function AgendaCard({ schedule, onViewSchedule }: {
  schedule: ReturnType<typeof useSchedule>
  onViewSchedule: () => void
}) {
  return (
    <section className="panel agenda-panel">
      <div className="panel-heading">
        <div>
          <h2>Today's agenda</h2>
          <p>{schedule.selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <button
          className="calendar-switch"
          onClick={schedule.goToToday}
          title="Jump to today"
        >
          {schedule.weekStart.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </button>
      </div>
      <div className="week-strip">
        {schedule.days.map(day => {
          const active = day.toDateString() === schedule.selectedDate.toDateString()
          return <button key={day.toISOString()} className={active ? 'day-active' : ''} onClick={() => schedule.setSelectedDate(day)}>
            <span>{day.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
            <strong>{day.getDate()}</strong>
            {active && <i />}
          </button>
        })}
      </div>
      <div className="agenda-events">
        {schedule.error && <p role="alert">{schedule.error}</p>}
        {!schedule.error && schedule.events.length === 0 && <p className="empty-tasks">No events for this day.</p>}
        {schedule.events.map(event => <DashboardEvent key={event.id} event={event} />)}
      </div>
      <button className="view-all" onClick={onViewSchedule}>View full schedule <span>→</span></button>
    </section>
  )
}

function DashboardEvent({ event }: { event: ApiCalendarEvent }) {
  const start = new Date(event.startAt)
  const end = new Date(event.endAt)
  const tone = event.color && ['blue', 'violet', 'purple', 'orange', 'green'].includes(event.color) ? event.color : 'blue'
  return (
    <div className="agenda-event-row">
      <div className="time-label">{start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      <article className={`event-card event-${tone}`}>
        <i />
        <div>
          <strong>{event.title}</strong>
          <span>{start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – {end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{event.location ? ` · ${event.location}` : ''}</span>
        </div>
      </article>
    </div>
  )
}
