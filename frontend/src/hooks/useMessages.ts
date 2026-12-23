import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  apiGet,
  apiPost,
  type ApiConversationSummary,
  type ApiMessage,
  type ApiUserSummary,
} from '../api/client'

export function useMessages(currentUserId: string | null, isMessagesPageActive: boolean) {
  const [conversations, setConversations] = useState<ApiConversationSummary[]>([])
  const [selectedPeer, setSelectedPeer] = useState<ApiUserSummary | null>(null)
  const [messages, setMessages] = useState<ApiMessage[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ApiUserSummary[]>([])
  const [searching, setSearching] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const refreshConversations = useCallback(async () => {
    if (!currentUserId) return
    try {
      const rows = await apiGet<ApiConversationSummary[]>('/messages/conversations')
      setConversations(rows)
    } catch { /* Keep last known conversation list on transient poll failure. */ }
  }, [currentUserId])

  const loadConversation = useCallback(async (peerId: string) => {
    if (!currentUserId) return
    try {
      const rows = await apiGet<ApiMessage[]>(`/messages/with/${peerId}`)
      setMessages(rows)
      setError('')
      setConversations(current =>
        current.map(conv => (conv.peer.id === peerId ? { ...conv, unreadCount: 0 } : conv)),
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load messages')
    }
  }, [currentUserId])

  // Initial load + background poll for conversations & unread counts
  useEffect(() => {
    if (!currentUserId) return
    let active = true
    const fetchConvs = () => {
      void apiGet<ApiConversationSummary[]>('/messages/conversations')
        .then(rows => {
          if (active) setConversations(rows)
        })
        .catch(() => undefined)
    }
    fetchConvs()
    const timer = window.setInterval(fetchConvs, 8000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [currentUserId])

  // Poll active conversation when viewing Messages page
  useEffect(() => {
    if (!currentUserId || !selectedPeer) return
    let active = true
    const peerId = selectedPeer.id
    const fetchThread = () => {
      void apiGet<ApiMessage[]>(`/messages/with/${peerId}`)
        .then(rows => {
          if (!active) return
          setMessages(rows)
          setError('')
          setConversations(current =>
            current.map(conv => (conv.peer.id === peerId ? { ...conv, unreadCount: 0 } : conv)),
          )
        })
        .catch(cause => {
          if (active) setError(cause instanceof Error ? cause.message : 'Unable to load messages')
        })
    }
    fetchThread()
    if (!isMessagesPageActive) {
      return () => { active = false }
    }
    const timer = window.setInterval(fetchThread, 3500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [currentUserId, selectedPeer, isMessagesPageActive])

  // Debounced user search
  useEffect(() => {
    if (!currentUserId) return
    const trimmed = searchQuery.trim()
    if (!trimmed) return
    let active = true
    const timer = window.setTimeout(() => {
      setSearching(true)
      const params = new URLSearchParams({ q: trimmed })
      void apiGet<ApiUserSummary[]>(`/users/search?${params}`)
        .then(rows => {
          if (active) setSearchResults(rows)
        })
        .catch(() => {
          if (active) setSearchResults([])
        })
        .finally(() => {
          if (active) setSearching(false)
        })
    }, 220)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [currentUserId, searchQuery])

  const selectPeer = useCallback((peer: ApiUserSummary) => {
    setSelectedPeer(peer)
    setSearchQuery('')
  }, [])

  const sendMessage = useCallback(async (content: string) => {
    const trimmed = content.trim()
    if (!currentUserId || !selectedPeer || !trimmed || sending) return false
    setSending(true)
    try {
      const saved = await apiPost<ApiMessage>('/messages', {
        recipientId: selectedPeer.id,
        content: trimmed,
      })
      setMessages(current => [...current, saved])
      setError('')
      await refreshConversations()
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to send message')
      return false
    } finally {
      setSending(false)
    }
  }, [currentUserId, selectedPeer, sending, refreshConversations])

  const activeConversations = useMemo(
    () => (currentUserId ? conversations : []),
    [currentUserId, conversations],
  )
  const activeMessages = useMemo(
    () => (currentUserId && selectedPeer ? messages : []),
    [currentUserId, selectedPeer, messages],
  )
  const activeSearchResults = useMemo(
    () => (currentUserId && searchQuery.trim() ? searchResults : []),
    [currentUserId, searchQuery, searchResults],
  )
  const totalUnread = useMemo(
    () => activeConversations.reduce((sum, item) => sum + item.unreadCount, 0),
    [activeConversations],
  )

  return {
    conversations: activeConversations,
    totalUnread,
    selectedPeer: currentUserId ? selectedPeer : null,
    selectPeer,
    messages: activeMessages,
    searchQuery,
    setSearchQuery,
    searchResults: activeSearchResults,
    searching: Boolean(searchQuery.trim() && searching),
    sending,
    error,
    sendMessage,
    reloadThread: selectedPeer ? () => loadConversation(selectedPeer.id) : undefined,
  }
}
