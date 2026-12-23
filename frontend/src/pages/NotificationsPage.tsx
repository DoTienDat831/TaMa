import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardList, FolderCheck, FolderPlus, MessageSquare, UserCheck, UserPlus, X } from 'lucide-react'
import {
  apiGet,
  apiPost,
  type ApiNotification,
  type ApiProjectMember,
  type ApiUserSummary,
} from '../api/client'
import type { useFriends } from '../hooks/useFriends'
import type { useNotifications } from '../hooks/useNotifications'
import { getUserInitials } from '../utils/dateTime'
import '../styles/notifications.css'

type FilterTab = 'ALL' | 'UNREAD' | 'FRIENDS' | 'PROJECTS' | 'MESSAGES'

type Props = {
  notificationState: ReturnType<typeof useNotifications>
  friendsState: ReturnType<typeof useFriends>
  onOpenChat: (peer: ApiUserSummary) => void
  onOpenProject: (projectId: string) => void
  onProjectJoined: () => void | Promise<void>
}

export default function NotificationsPage({
  notificationState,
  friendsState,
  onOpenChat,
  onOpenProject,
  onProjectJoined,
}: Props) {
  const { notifications, unreadCount, markRead, markAllRead, reload } = notificationState
  const { friendships, acceptRequest, declineRequest, busyId, error } = friendsState
  const [tab, setTab] = useState<FilterTab>('ALL')
  const [pendingInvites, setPendingInvites] = useState<ApiProjectMember[]>([])
  const [joinedProjectsByInvite, setJoinedProjectsByInvite] = useState<Record<string, string>>({})
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null)
  const [inviteError, setInviteError] = useState('')

  useEffect(() => {
    let active = true
    void apiGet<ApiProjectMember[]>('/projects/invites')
      .then(rows => {
        if (active) setPendingInvites(rows)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [notifications.length])

  const pendingInviteIds = useMemo(
    () => new Set(pendingInvites.map(invite => invite.id)),
    [pendingInvites],
  )

  const visibleNotifications = useMemo(() => {
    return notifications.filter(item => {
      if (tab === 'UNREAD') return !item.readAt
      if (tab === 'FRIENDS') return item.type === 'FRIEND_REQUEST' || item.type === 'FRIEND_ACCEPTED'
      if (tab === 'PROJECTS') {
        return item.type === 'PROJECT_INVITE' || item.type === 'PROJECT_ACCEPTED' || item.type === 'TASK_ASSIGNED' || item.type === 'PROJECT_MESSAGE'
      }
      if (tab === 'MESSAGES') return item.type === 'NEW_MESSAGE' || item.type === 'PROJECT_MESSAGE'
      return true
    })
  }, [notifications, tab])

  const handleAcceptFriend = async (notification: ApiNotification) => {
    if (!notification.referenceId) return
    const ok = await acceptRequest(notification.referenceId)
    if (ok) {
      await markRead(notification.id)
      await reload()
    }
  }

  const handleDeclineFriend = async (notification: ApiNotification) => {
    if (!notification.referenceId) return
    const ok = await declineRequest(notification.referenceId)
    if (ok) {
      await markRead(notification.id)
      await reload()
    }
  }

  const handleAcceptProjectInvite = async (notification: ApiNotification) => {
    if (!notification.referenceId || inviteBusyId) return
    const inviteId = notification.referenceId
    setInviteBusyId(inviteId)
    setInviteError('')
    try {
      const accepted = await apiPost<ApiProjectMember>(`/projects/invites/${inviteId}/accept`, {})
      setPendingInvites(current => current.filter(item => item.id !== inviteId))
      setJoinedProjectsByInvite(current => ({ ...current, [inviteId]: accepted.projectId }))
      await markRead(notification.id)
      await onProjectJoined()
      await reload()
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : 'Unable to accept project invitation')
    } finally {
      setInviteBusyId(null)
    }
  }

  const handleDeclineProjectInvite = async (notification: ApiNotification) => {
    if (!notification.referenceId || inviteBusyId) return
    const inviteId = notification.referenceId
    setInviteBusyId(inviteId)
    setInviteError('')
    try {
      await apiPost<void>(`/projects/invites/${inviteId}/decline`, {})
      setPendingInvites(current => current.filter(item => item.id !== inviteId))
      await markRead(notification.id)
      await reload()
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : 'Unable to decline project invitation')
    } finally {
      setInviteBusyId(null)
    }
  }

  const handleOpenChat = (notification: ApiNotification) => {
    if (!notification.actor) return
    if (!notification.readAt) void markRead(notification.id)
    onOpenChat(notification.actor)
  }

  return (
    <section className="page-content notifications-page">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
        </div>

        {unreadCount > 0 && (
          <button type="button" className="calendar-switch mark-all-button" onClick={() => void markAllRead()}>
            <Check size={13} />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      {(error || inviteError) && <p className="api-error" role="alert">{error || inviteError}</p>}

      <section className="panel notifications-panel">
        <div className="task-tabs page-task-tabs">
          <button className={tab === 'ALL' ? 'selected' : ''} onClick={() => setTab('ALL')}>
            All <span>{notifications.length}</span>
          </button>
          <button className={tab === 'UNREAD' ? 'selected' : ''} onClick={() => setTab('UNREAD')}>
            Unread {unreadCount > 0 && <span>{unreadCount}</span>}
          </button>
          <button className={tab === 'FRIENDS' ? 'selected' : ''} onClick={() => setTab('FRIENDS')}>
            Friends
          </button>
          <button className={tab === 'PROJECTS' ? 'selected' : ''} onClick={() => setTab('PROJECTS')}>
            Projects
          </button>
          <button className={tab === 'MESSAGES' ? 'selected' : ''} onClick={() => setTab('MESSAGES')}>
            Messages
          </button>
        </div>

        <div className="notification-feed">
          {visibleNotifications.length === 0 && (
            <div className="empty-tasks">
              No notifications in this view.
            </div>
          )}

          {visibleNotifications.map(item => {
            const isUnread = !item.readAt
            const matchingFriendship = item.type === 'FRIEND_REQUEST' && item.referenceId
              ? friendships.find(f => f.id === item.referenceId)
              : null
            const isPendingFriendRequest = Boolean(
              matchingFriendship && matchingFriendship.status === 'PENDING' && matchingFriendship.incoming,
            )
            const isAcceptedFriend = Boolean(matchingFriendship && matchingFriendship.status === 'ACCEPTED')

            const isPendingProjectInvite = Boolean(
              item.type === 'PROJECT_INVITE' && item.referenceId && pendingInviteIds.has(item.referenceId),
            )
            const joinedProjectId = item.type === 'PROJECT_INVITE' && item.referenceId
              ? joinedProjectsByInvite[item.referenceId] ?? null
              : null

            return (
              <article
                key={item.id}
                className={`notification-card ${isUnread ? 'is-unread' : ''}`}
                onClick={() => { if (isUnread) void markRead(item.id) }}
              >
                <div className="notification-avatar-wrap">
                  <div className="chat-avatar">
                    {getUserInitials(item.actor?.fullName)}
                  </div>
                  <span className={`notification-type-badge type-${item.type.toLowerCase()}`}>
                    {item.type === 'FRIEND_REQUEST' && <UserPlus size={10} />}
                    {item.type === 'FRIEND_ACCEPTED' && <UserCheck size={10} />}
                    {item.type === 'NEW_MESSAGE' && <MessageSquare size={10} />}
                    {item.type === 'PROJECT_INVITE' && <FolderPlus size={10} />}
                    {item.type === 'PROJECT_ACCEPTED' && <FolderCheck size={10} />}
                    {item.type === 'TASK_ASSIGNED' && <ClipboardList size={10} />}
                    {item.type === 'PROJECT_MESSAGE' && <MessageSquare size={10} />}
                  </span>
                </div>

                <div className="notification-body">
                  <div className="notification-title-row">
                    <strong>{item.title}</strong>
                    <time>
                      {new Date(item.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                  <p>{item.body}</p>

                  <div className="notification-actions" onClick={event => event.stopPropagation()}>
                    {item.type === 'FRIEND_REQUEST' && isPendingFriendRequest && (
                      <>
                        <button
                          type="button"
                          className="notif-btn notif-btn-primary"
                          disabled={busyId === item.referenceId}
                          onClick={() => void handleAcceptFriend(item)}
                        >
                          <Check size={12} />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          className="notif-btn notif-btn-ghost"
                          disabled={busyId === item.referenceId}
                          onClick={() => void handleDeclineFriend(item)}
                        >
                          <X size={12} />
                          <span>Decline</span>
                        </button>
                      </>
                    )}

                    {item.type === 'FRIEND_REQUEST' && isAcceptedFriend && (
                      <span className="notif-status-tag">Accepted</span>
                    )}

                    {item.type === 'PROJECT_INVITE' && isPendingProjectInvite && (
                      <>
                        <button
                          type="button"
                          className="notif-btn notif-btn-primary"
                          disabled={inviteBusyId === item.referenceId}
                          onClick={() => void handleAcceptProjectInvite(item)}
                        >
                          <Check size={12} />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          className="notif-btn notif-btn-ghost"
                          disabled={inviteBusyId === item.referenceId}
                          onClick={() => void handleDeclineProjectInvite(item)}
                        >
                          <X size={12} />
                          <span>Decline</span>
                        </button>
                      </>
                    )}

                    {item.type === 'PROJECT_INVITE' && joinedProjectId && (
                      <>
                        <span className="notif-status-tag">Joined</span>
                        <button
                          type="button"
                          className="notif-btn notif-btn-secondary"
                          onClick={() => onOpenProject(joinedProjectId)}
                        >
                          <FolderPlus size={12} />
                          <span>Open project</span>
                        </button>
                      </>
                    )}

                    {item.actor && (item.type === 'NEW_MESSAGE' || item.type === 'FRIEND_ACCEPTED' || isAcceptedFriend) && (
                      <button
                        type="button"
                        className="notif-btn notif-btn-secondary"
                        onClick={() => handleOpenChat(item)}
                      >
                        <MessageSquare size={12} />
                        <span>Open chat</span>
                      </button>
                    )}

                    {(item.type === 'PROJECT_ACCEPTED' || item.type === 'TASK_ASSIGNED' || item.type === 'PROJECT_MESSAGE') && item.referenceId && (
                      <button
                        type="button"
                        className="notif-btn notif-btn-secondary"
                        onClick={() => {
                          if (!item.readAt) void markRead(item.id)
                          onOpenProject(item.referenceId!)
                        }}
                      >
                        <FolderPlus size={12} />
                        <span>Open project</span>
                      </button>
                    )}
                  </div>
                </div>

                {isUnread && <span className="notification-unread-dot" aria-label="Unread" />}
              </article>
            )
          })}
        </div>
      </section>
    </section>
  )
}
