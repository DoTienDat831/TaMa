import { useEffect, useRef, useState } from 'react'
import { Bell, LogOut, Settings } from 'lucide-react'
import type { ApiUser } from '../api/client'
import type { Task } from '../hooks/useTasks'
import UserAvatar from './UserAvatar'

type Props = {
  activeLabel: string
  search: string
  onSearch: (value: string) => void
  user: ApiUser | null
  tasks: Task[]
  unreadNotifications: number
  notificationsEnabled: boolean
  onOpenSettings: () => void
  onOpenTasks: () => void
  onOpenNotifications: () => void
  onLogout: () => void
}

export default function TopBar({
  activeLabel,
  search,
  onSearch,
  user,
  tasks,
  unreadNotifications,
  notificationsEnabled,
  onOpenSettings,
  onOpenTasks,
  onOpenNotifications,
  onLogout,
}: Props) {
  const searchRef = useRef<HTMLInputElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const [openMenu, setOpenMenu] = useState<'none' | 'notifications' | 'profile'>('none')

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (event.key === 'Escape') {
        setOpenMenu('none')
      }
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target as Node)) {
        setOpenMenu('none')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const alertTasks = tasks.filter(task => !task.done && (task.isOverdue || task.dueToday))
  const hasAlerts = unreadNotifications > 0 || (notificationsEnabled && alertTasks.length > 0)

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Workspace</span>
        <b>/</b>
        <strong>{activeLabel}</strong>
      </div>

      <div className="top-actions" ref={actionsRef}>
        <div className="search-box">
          <span>⌕</span>

          <input
            ref={searchRef}
            aria-label="Search tasks"
            placeholder="Search tasks, notes, projects..."
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />

          <kbd>⌘ K</kbd>
        </div>

        <div className="notifications-wrap">
          <button
            className="icon-button"
            aria-label="Notifications"
            aria-expanded={openMenu === 'notifications'}
            onClick={() => setOpenMenu(current => current === 'notifications' ? 'none' : 'notifications')}
          >
            <Bell size={15} />
            {hasAlerts && <i />}
          </button>

          {openMenu === 'notifications' && (
            <div className="notifications-popover" role="dialog" aria-label="Task notifications">
              <div className="notifications-head">
                <strong>Reminders</strong>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => { setOpenMenu('none'); onOpenNotifications() }}
                >
                  All activity{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
                </button>
              </div>
              {unreadNotifications > 0 && (
                <button
                  type="button"
                  className="notifications-banner"
                  onClick={() => { setOpenMenu('none'); onOpenNotifications() }}
                >
                  You have {unreadNotifications} unread notification{unreadNotifications > 1 ? 's' : ''} →
                </button>
              )}
              {!notificationsEnabled ? (
                <p className="notifications-empty">Task reminders are turned off in Settings.</p>
              ) : alertTasks.length === 0 ? (
                <p className="notifications-empty">You're all caught up on tasks today.</p>
              ) : (
                <>
                  <ul className="notifications-list">
                    {alertTasks.slice(0, 4).map(task => (
                      <li key={task.id}>
                        <strong>{task.title}</strong>
                        <span className={task.isOverdue ? 'text-overdue' : ''}>
                          {task.isOverdue ? 'Overdue' : 'Due today'} · {task.due}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="text-button"
                    style={{ marginTop: 8 }}
                    onClick={() => { setOpenMenu('none'); onOpenTasks() }}
                  >
                    View all tasks →
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="profile-menu-wrap">
          <button
            type="button"
            className="top-avatar"
            title={user?.fullName ?? 'Account menu'}
            aria-label="Account menu"
            aria-expanded={openMenu === 'profile'}
            onClick={() => setOpenMenu(current => current === 'profile' ? 'none' : 'profile')}
          >
            <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} className="top-avatar-inner" />
          </button>

          {openMenu === 'profile' && (
            <div className="profile-popover" role="menu" aria-label="Account options">
              <div className="profile-popover-head">
                <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} className="profile-popover-avatar" />
                <div className="profile-popover-user">
                  <strong>{user?.fullName ?? 'User'}</strong>
                  <span>{user?.email ?? ''}</span>
                </div>
              </div>

              <div className="profile-popover-divider" />

              <button
                type="button"
                className="profile-popover-item"
                role="menuitem"
                onClick={() => { setOpenMenu('none'); onOpenSettings() }}
              >
                <Settings size={14} aria-hidden="true" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                className="profile-popover-item is-danger"
                role="menuitem"
                onClick={() => { setOpenMenu('none'); onLogout() }}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
