import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Send, Users } from 'lucide-react'
import { apiGet, apiPost, type ApiProjectMessage } from '../api/client'
import UserAvatar from './UserAvatar'
import '../styles/messages.css'

type Props = {
  projectId: string
  projectName: string
  memberCount: number
  currentUserId: string
  embedded?: boolean
}

export default function ProjectGroupChatTab({
  projectId,
  projectName,
  memberCount,
  currentUserId,
  embedded = false,
}: Props) {
  const [messages, setMessages] = useState<ApiProjectMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    const loadMessages = () => {
      void apiGet<ApiProjectMessage[]>(`/projects/${projectId}/messages`)
        .then(rows => {
          if (active) {
            setMessages(rows)
            setError('')
          }
        })
        .catch(cause => {
          if (active) setError(cause instanceof Error ? cause.message : 'Unable to load group chat')
        })
    }
    loadMessages()
    const timer = window.setInterval(loadMessages, 3500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [projectId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, projectId])

  const submitMessage = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed || sending) return
    setSending(true)
    try {
      const saved = await apiPost<ApiProjectMessage>(`/projects/${projectId}/messages`, { content: trimmed })
      setMessages(current => [...current, saved])
      setDraft('')
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to send message')
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submitMessage()
    }
  }

  return (
    <section className={embedded ? 'project-group-chat is-embedded' : 'panel project-group-chat'}>
      <header className="thread-header">
        <div className="group-chat-badge" aria-hidden="true">
          <Users size={16} />
        </div>
        <div className="thread-peer-info">
          <h2>{projectName} · Group Chat</h2>
          <span>{memberCount} members</span>
        </div>
      </header>

      {error && <p className="api-error" role="alert" style={{ margin: '10px 16px 0' }}>{error}</p>}

      <div className="thread-body project-chat-body">
        {messages.length === 0 && (
          <div className="thread-empty">
            Start the group conversation for <strong>{projectName}</strong>!
          </div>
        )}

        {messages.map(message => {
          const isMine = message.sender.id === currentUserId
          return (
            <div key={message.id} className={`group-msg-row ${isMine ? 'is-mine' : 'is-theirs'}`}>
              {!isMine && (
                <UserAvatar
                  fullName={message.sender.fullName}
                  avatarUrl={message.sender.avatarUrl}
                  className="group-msg-avatar"
                />
              )}
              <div className="group-msg-stack">
                {!isMine && <span className="group-msg-sender">{message.sender.fullName}</span>}
                <div className="message-bubble">
                  <p>{message.content}</p>
                  <time>
                    {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      <form className="thread-composer" onSubmit={event => void submitMessage(event)}>
        <textarea
          rows={1}
          placeholder={`Message ${projectName} group…`}
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className="primary-button send-button"
          disabled={!draft.trim() || sending}
          aria-label="Send group message"
        >
          <Send size={14} />
          <span>{sending ? 'Sending…' : 'Send'}</span>
        </button>
      </form>
    </section>
  )
}
