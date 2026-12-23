import {
  LayoutDashboard,
  LayoutList,
  FolderKanban,
  CalendarRange,
  MessageSquare,
  Bell,
  CheckCircle2,
  Settings,
  Search,
  UserPlus,
  Check,
} from 'lucide-react'
import type { ApiConversationSummary, ApiProject, ApiUser, ApiUserSummary } from '../api/client'
import type { RelationshipInfo } from '../hooks/useFriends'
import UserAvatar from './UserAvatar'

export type BuiltInPage = 'Dashboard' | 'Tasks' | 'Projects' | 'Schedule' | 'Messages' | 'Notifications' | 'Finished' | 'Setting'

export type NavTarget =
  | { kind: 'page'; page: BuiltInPage }
  | { kind: 'project'; projectId: string }

type Props = {
  collapsed: boolean
  active: NavTarget
  onNavigate: (target: NavTarget) => void
  onToggle: () => void
  projects: ApiProject[]
  user: ApiUser | null
  taskCount: number
  finishedProjectCount: number
  unreadMessages: number
  unreadNotifications: number
  conversations: ApiConversationSummary[]
  peopleQuery: string
  onPeopleQueryChange: (value: string) => void
  peopleResults: ApiUserSummary[]
  searchingPeople: boolean
  selectedPeerId: string | null
  onSelectPerson: (peer: ApiUserSummary) => void
  getRelationship: (userId: string) => RelationshipInfo
  onAddFriend: (userId: string) => void | Promise<boolean>
  onAcceptFriend: (friendshipId: string) => void | Promise<boolean>
  friendBusyId: string | null
  onAddProject: () => void
}

const nav: { name: BuiltInPage; label: string; icon: ReturnType<typeof LayoutDashboard> }[] = [
  { name: 'Dashboard', label: 'Dashboard', icon: <LayoutDashboard /> },
  { name: 'Tasks', label: 'Tasks', icon: <LayoutList /> },
  { name: 'Projects', label: 'Projects', icon: <FolderKanban /> },
  { name: 'Schedule', label: 'Schedule', icon: <CalendarRange /> },
  { name: 'Messages', label: 'Messages', icon: <MessageSquare /> },
  { name: 'Notifications', label: 'Notifications', icon: <Bell /> },
  { name: 'Finished', label: 'Project Finished', icon: <CheckCircle2 /> },
  { name: 'Setting', label: 'Setting', icon: <Settings /> },
]

export default function Sidebar({
  collapsed,
  active,
  onNavigate,
  onToggle,
  projects,
  user,
  taskCount,
  finishedProjectCount,
  unreadMessages,
  unreadNotifications,
  conversations,
  peopleQuery,
  onPeopleQueryChange,
  peopleResults,
  searchingPeople,
  selectedPeerId,
  onSelectPerson,
  getRelationship,
  onAddFriend,
  onAcceptFriend,
  friendBusyId,
  onAddProject,
}: Props) {
  const hasSearch = peopleQuery.trim().length > 0

  return (
    <aside className="sidebar">
      <div className="side-brand">
        <div className="brand brand-light">
          <span className="brand-mark">t</span>
          {!collapsed && <span>Tama</span>}
        </div>
      </div>

      {!collapsed && <div className="workspace-label">WORKSPACE</div>}

      <nav className="side-nav">
        {nav.map((item) => {
          const isActive = active.kind === 'page' && active.page === item.name
          return (
            <button
              key={item.name}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate({ kind: 'page', page: item.name })}
              title={collapsed ? item.label : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>

              {!collapsed && (
                <>
                  <span>{item.label}</span>
                  {item.name === 'Tasks' && (
                    <span className="nav-count">{taskCount}</span>
                  )}
                  {item.name === 'Projects' && projects.length > 0 && (
                    <span className="nav-count">{projects.length}</span>
                  )}
                  {item.name === 'Finished' && finishedProjectCount > 0 && (
                    <span className="nav-count">{finishedProjectCount}</span>
                  )}
                  {item.name === 'Messages' && unreadMessages > 0 && (
                    <span className="nav-count nav-unread">{unreadMessages}</span>
                  )}
                  {item.name === 'Notifications' && unreadNotifications > 0 && (
                    <span className="nav-count nav-unread">{unreadNotifications}</span>
                  )}
                </>
              )}
            </button>
          )
        })}
      </nav>

      {!collapsed && (
        <div className="side-section">
          <div className="section-label">
            YOUR PROJECTS
            <button aria-label="Add project" onClick={onAddProject}>
              ＋
            </button>
          </div>

          {projects.map(project => {
            const isActiveProject = active.kind === 'project' && active.projectId === project.id
            return (
              <button
                key={project.id}
                className={`project-item ${isActiveProject ? 'active' : ''}`}
                onClick={() => onNavigate({ kind: 'project', projectId: project.id })}
              >
                <i className={`project-dot ${project.color || 'blue'}`} />
                {project.name}
              </button>
            )
          })}

          <button className="project-add" onClick={onAddProject}>
            ＋ &nbsp;Add project
          </button>
        </div>
      )}

      {!collapsed && (
        <div className="side-section side-people">
          <div className="section-label">
            PEOPLE &amp; CHAT
          </div>

          <div className="sidebar-search">
            <Search size={12} aria-hidden="true" />
            <input
              type="search"
              aria-label="Find people by name or email"
              placeholder="Find people..."
              value={peopleQuery}
              onChange={event => onPeopleQueryChange(event.target.value)}
            />
          </div>

          {hasSearch ? (
            <div className="sidebar-people-list">
              {searchingPeople && <span className="sidebar-people-hint">Searching…</span>}
              {!searchingPeople && peopleResults.length === 0 && (
                <span className="sidebar-people-hint">No users found</span>
              )}
              {peopleResults.map(person => {
                const rel = getRelationship(person.id)
                return (
                  <div
                    key={person.id}
                    className={`sidebar-person-row ${selectedPeerId === person.id && active.kind === 'page' && active.page === 'Messages' ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="sidebar-person-main"
                      onClick={() => onSelectPerson(person)}
                      title={`Chat with ${person.fullName} (${person.email})`}
                    >
                      <UserAvatar fullName={person.fullName} avatarUrl={person.avatarUrl} className="person-avatar" />
                      <span className="person-meta">
                        <strong>{person.fullName}</strong>
                        <small>{person.email}</small>
                      </span>
                    </button>

                    {rel.status === 'NONE' && (
                      <button
                        type="button"
                        className="person-action-btn"
                        title="Add friend"
                        aria-label={`Add ${person.fullName} as friend`}
                        disabled={friendBusyId === person.id}
                        onClick={() => void onAddFriend(person.id)}
                      >
                        <UserPlus size={11} />
                      </button>
                    )}
                    {rel.status === 'PENDING_IN' && rel.friendshipId && (
                      <button
                        type="button"
                        className="person-action-btn is-accept"
                        title="Accept friend request"
                        aria-label={`Accept friend request from ${person.fullName}`}
                        disabled={friendBusyId === rel.friendshipId}
                        onClick={() => void onAcceptFriend(rel.friendshipId!)}
                      >
                        <Check size={11} />
                      </button>
                    )}
                    {rel.status === 'PENDING_OUT' && (
                      <span className="person-status-pill" title="Request sent">Sent</span>
                    )}
                    {rel.status === 'FRIEND' && (
                      <span className="person-status-pill is-friend" title="Friends">✓</span>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="sidebar-people-list">
              {conversations.slice(0, 5).map(conv => (
                <button
                  key={conv.peer.id}
                  className={`sidebar-person-item ${selectedPeerId === conv.peer.id && active.kind === 'page' && active.page === 'Messages' ? 'active' : ''}`}
                  onClick={() => onSelectPerson(conv.peer)}
                  title={conv.peer.email}
                >
                  <UserAvatar fullName={conv.peer.fullName} avatarUrl={conv.peer.avatarUrl} className="person-avatar" />
                  <span className="person-meta">
                    <strong>{conv.peer.fullName}</strong>
                    <small>{conv.lastMessage}</small>
                  </span>
                  {conv.unreadCount > 0 && (
                    <span className="person-unread">{conv.unreadCount}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!collapsed && (
        <div className="sidebar-bottom">
          <button
            className="profile"
            onClick={() => onNavigate({ kind: 'page', page: 'Setting' })}
          >
            <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} className="avatar" />

            <span className="profile-info">
              <strong>{user?.fullName ?? 'User'}</strong>
            </span>

            <span className="profile-menu">···</span>
          </button>
        </div>
      )}

      {collapsed && (
        <button
          className="collapsed-avatar"
          title={user?.fullName ?? 'User'}
          onClick={() => onNavigate({ kind: 'page', page: 'Setting' })}
        >
          <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} className="collapsed-avatar-inner" />
        </button>
      )}

      <button
        className="collapse-button"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        onClick={onToggle}
      >
        {collapsed ? '»' : '«'}
      </button>
    </aside>
  )
}
