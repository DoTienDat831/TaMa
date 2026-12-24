import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, Search, Send, UserMinus, UserPlus, Users } from 'lucide-react'
import { apiGet, type ApiProjectGroupChat, type ApiUserSummary } from '../api/client'
import type { useFriends } from '../hooks/useFriends'
import type { useMessages } from '../hooks/useMessages'
import ProjectGroupChatTab from '../components/ProjectGroupChatTab'
import UserAvatar from '../components/UserAvatar'
import ConfirmDialog from '../components/ConfirmDialog'
import '../styles/messages.css'

type Props = {
  currentUserId: string
  messaging: ReturnType<typeof useMessages>
  friendsState: ReturnType<typeof useFriends>
}

export default function MessagesPage({ currentUserId, messaging, friendsState }: Props) {
  const {
    conversations,
    selectedPeer,
    selectPeer,
    messages,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    sending,
    error,
    sendMessage,
  } = messaging

  const { acceptedFriends, getRelationship, sendFriendRequest, acceptRequest, unfriend, busyId } = friendsState

  const [draft, setDraft] = useState('')
  const [groupChats, setGroupChats] = useState<ApiProjectGroupChat[]>([])
  const [selectedGroup, setSelectedGroup] = useState<ApiProjectGroupChat | null>(null)
  const [unfriending, setUnfriending] = useState<{ friendshipId: string; peer: ApiUserSummary } | null>(null)
  const threadEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    const loadGroups = () => {
      void apiGet<ApiProjectGroupChat[]>('/projects/group-chats')
        .then(rows => {
          if (active) setGroupChats(rows)
        })
        .catch(() => undefined)
    }
    loadGroups()
    const timer = window.setInterval(loadGroups, 8000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [currentUserId])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, selectedPeer?.id])

  const submitMessage = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    if (!draft.trim() || sending) return
    const ok = await sendMessage(draft)
    if (ok) setDraft('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submitMessage()
    }
  }

  const hasSearch = searchQuery.trim().length > 0
  const selectedRel = selectedPeer ? getRelationship(selectedPeer.id) : null

  return (
    <section className="page-content messages-page">
      <div className="page-header">
        <div>
          <h1>Messages</h1>
        </div>
      </div>

      {error && <p className="api-error" role="alert">{error}</p>}

      <div className="messages-layout panel">
        <aside className="messages-sidebar">
          <div className="messages-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search users by name or email"
              placeholder="Find people by name or email..."
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="messages-list">
            {hasSearch ? (
              <>
                <div className="messages-list-label">SEARCH RESULTS</div>
                {searching && <p className="messages-empty">Searching…</p>}
                {!searching && searchResults.length === 0 && (
                  <p className="messages-empty">No matching users found.</p>
                )}
                {searchResults.map(person => {
                  const rel = getRelationship(person.id)
                  return (
                    <div
                      key={person.id}
                      className={`conversation-item ${selectedPeer?.id === person.id ? 'active' : ''}`}
                    >
                      <button
                        type="button"
                        className="conversation-main"
                        onClick={() => { setSelectedGroup(null); selectPeer(person) }}
                      >
                        <UserAvatar fullName={person.fullName} avatarUrl={person.avatarUrl} className="chat-avatar" />
                        <div className="conversation-copy">
                          <strong>{person.fullName}</strong>
                          <span>{person.email}</span>
                        </div>
                      </button>

                      {rel.status === 'NONE' && (
                        <button
                          type="button"
                          className="friend-chip-btn"
                          disabled={busyId === person.id}
                          onClick={() => void sendFriendRequest(person.id)}
                        >
                          <UserPlus size={12} />
                          <span>Add</span>
                        </button>
                      )}
                      {rel.status === 'PENDING_IN' && rel.friendshipId && (
                        <button
                          type="button"
                          className="friend-chip-btn is-accept"
                          disabled={busyId === rel.friendshipId}
                          onClick={() => void acceptRequest(rel.friendshipId!)}
                        >
                          <Check size={12} />
                          <span>Accept</span>
                        </button>
                      )}
                      {rel.status === 'PENDING_OUT' && (
                        <span className="friend-chip-label">Pending</span>
                      )}
                      {rel.status === 'FRIEND' && rel.friendshipId && (
                        <button
                          type="button"
                          className="friend-chip-btn is-danger"
                          title="Remove friend"
                          disabled={busyId === rel.friendshipId}
                          onClick={() => setUnfriending({ friendshipId: rel.friendshipId!, peer: person })}
                        >
                          <UserMinus size={12} />
                          <span>Unfriend</span>
                        </button>
                      )}
                    </div>
                  )
                })}
              </>
            ) : (
              <>
                {groupChats.length > 0 && (
                  <>
                    <div className="messages-list-label">PROJECT GROUPS</div>
                    {groupChats.map(group => (
                      <button
                        key={group.projectId}
                        className={`conversation-item ${selectedGroup?.projectId === group.projectId ? 'active' : ''}`}
                        onClick={() => setSelectedGroup(group)}
                      >
                        <div className="group-chat-badge" aria-hidden="true">
                          <Users size={15} />
                        </div>
                        <div className="conversation-copy">
                          <div className="conversation-top">
                            <strong>{group.projectName}</strong>
                            <time>{group.memberCount} members</time>
                          </div>
                          <div className="conversation-bottom">
                            <span>{group.lastMessage || 'No messages yet'}</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </>
                )}

                <div className="messages-list-label">RECENT CONVERSATIONS</div>
                {conversations.length === 0 && (
                  <p className="messages-empty">No conversations yet. Search for a user above to start chatting.</p>
                )}
                {conversations.map(conv => (
                  <button
                    key={conv.peer.id}
                    className={`conversation-item ${!selectedGroup && selectedPeer?.id === conv.peer.id ? 'active' : ''}`}
                    onClick={() => { setSelectedGroup(null); selectPeer(conv.peer) }}
                  >
                    <UserAvatar fullName={conv.peer.fullName} avatarUrl={conv.peer.avatarUrl} className="chat-avatar" />
                    <div className="conversation-copy">
                      <div className="conversation-top">
                        <strong>{conv.peer.fullName}</strong>
                        <time>
                          {new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                      <div className="conversation-bottom">
                        <span>{conv.lastMessage}</span>
                        {conv.unreadCount > 0 && <b className="unread-pill">{conv.unreadCount}</b>}
                      </div>
                    </div>
                  </button>
                ))}

                {acceptedFriends.length > 0 && (
                  <>
                    <div className="messages-list-label">FRIENDS ({acceptedFriends.length})</div>
                    {acceptedFriends.map(item => (
                      <div
                        key={item.id}
                        className={`conversation-item ${!selectedGroup && selectedPeer?.id === item.peer.id ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          className="conversation-main"
                          onClick={() => { setSelectedGroup(null); selectPeer(item.peer) }}
                        >
                          <UserAvatar fullName={item.peer.fullName} avatarUrl={item.peer.avatarUrl} className="chat-avatar" />
                          <div className="conversation-copy">
                            <strong>{item.peer.fullName}</strong>
                            <span>{item.peer.email}</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          className="friend-icon-remove"
                          title={`Unfriend ${item.peer.fullName}`}
                          aria-label={`Unfriend ${item.peer.fullName}`}
                          disabled={busyId === item.id}
                          onClick={() => setUnfriending({ friendshipId: item.id, peer: item.peer })}
                        >
                          <UserMinus size={13} />
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </aside>

        <section className="messages-thread">
          {selectedGroup ? (
            <ProjectGroupChatTab
              projectId={selectedGroup.projectId}
              projectName={selectedGroup.projectName}
              memberCount={selectedGroup.memberCount}
              currentUserId={currentUserId}
              embedded
            />
          ) : selectedPeer ? (
            <>
              <header className="thread-header">
                <UserAvatar fullName={selectedPeer.fullName} avatarUrl={selectedPeer.avatarUrl} className="chat-avatar" />
                <div className="thread-peer-info">
                  <h2>{selectedPeer.fullName}</h2>
                  <span>{selectedPeer.email}</span>
                </div>
                {selectedRel?.status === 'NONE' && (
                  <button
                    type="button"
                    className="friend-chip-btn"
                    disabled={busyId === selectedPeer.id}
                    onClick={() => void sendFriendRequest(selectedPeer.id)}
                  >
                    <UserPlus size={12} />
                    <span>Add friend</span>
                  </button>
                )}
                {selectedRel?.status === 'PENDING_IN' && selectedRel.friendshipId && (
                  <button
                    type="button"
                    className="friend-chip-btn is-accept"
                    disabled={busyId === selectedRel.friendshipId}
                    onClick={() => void acceptRequest(selectedRel.friendshipId!)}
                  >
                    <Check size={12} />
                    <span>Accept</span>
                  </button>
                )}
                {selectedRel?.status === 'PENDING_OUT' && (
                  <span className="friend-chip-label">Request sent</span>
                )}
                {selectedRel?.status === 'FRIEND' && selectedRel.friendshipId && (
                  <div className="thread-friend-actions">
                    <span className="friend-chip-label is-friend">Friends</span>
                    <button
                      type="button"
                      className="friend-chip-btn is-danger"
                      disabled={busyId === selectedRel.friendshipId}
                      onClick={() => setUnfriending({ friendshipId: selectedRel.friendshipId!, peer: selectedPeer })}
                    >
                      <UserMinus size={12} />
                      <span>Unfriend</span>
                    </button>
                  </div>
                )}
              </header>

              <div className="thread-body">
                {messages.length === 0 && (
                  <div className="thread-empty">
                    Say hello to <strong>{selectedPeer.fullName}</strong>!
                  </div>
                )}

                {messages.map(message => {
                  const isMine = message.senderId === currentUserId
                  return (
                    <div key={message.id} className={`message-bubble-row ${isMine ? 'is-mine' : 'is-theirs'}`}>
                      <div className="message-bubble">
                        <p>{message.content}</p>
                        <time>
                          {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                    </div>
                  )
                })}
                <div ref={threadEndRef} />
              </div>

              <form className="thread-composer" onSubmit={submitMessage}>
                <textarea
                  rows={1}
                  placeholder={`Message ${selectedPeer.fullName}…`}
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                />
                <button
                  type="submit"
                  className="primary-button send-button"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                >
                  <Send size={14} />
                  <span>{sending ? 'Sending…' : 'Send'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="thread-placeholder">
              <h3>Select a conversation</h3>
              <p>Choose a recent chat or search for a person by name or email to add friends and send direct messages.</p>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(unfriending)}
        title="Remove friend?"
        message={unfriending ? `Remove ${unfriending.peer.fullName} from your friends list?` : ''}
        confirmLabel="Unfriend"
        tone="danger"
        onCancel={() => setUnfriending(null)}
        onConfirm={async () => {
          if (unfriending) await unfriend(unfriending.friendshipId)
          setUnfriending(null)
        }}
      />
    </section>
  )
}
