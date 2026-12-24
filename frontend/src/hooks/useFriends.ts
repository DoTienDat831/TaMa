import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiDelete, apiGet, apiPost, type ApiFriendship } from '../api/client'

export type RelationshipInfo = {
  status: 'NONE' | 'FRIEND' | 'PENDING_OUT' | 'PENDING_IN'
  friendshipId: string | null
}

export function useFriends(currentUserId: string | null) {
  const [friendships, setFriendships] = useState<ApiFriendship[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!currentUserId) return
    try {
      const rows = await apiGet<ApiFriendship[]>('/friends')
      setFriendships(rows)
      setError('')
    } catch { /* Keep previous state on transient poll error. */ }
  }, [currentUserId])

  useEffect(() => {
    if (!currentUserId) return
    let active = true
    const fetchFriends = () => {
      void apiGet<ApiFriendship[]>('/friends')
        .then(rows => {
          if (active) setFriendships(rows)
        })
        .catch(() => undefined)
    }
    fetchFriends()
    const timer = window.setInterval(fetchFriends, 8000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [currentUserId])

  const activeFriendships = useMemo(
    () => (currentUserId ? friendships : []),
    [currentUserId, friendships],
  )

  const getRelationship = useCallback((userId: string): RelationshipInfo => {
    const match = activeFriendships.find(item => item.peer.id === userId)
    if (!match) return { status: 'NONE', friendshipId: null }
    if (match.status === 'ACCEPTED') return { status: 'FRIEND', friendshipId: match.id }
    if (match.status === 'PENDING') {
      return {
        status: match.incoming ? 'PENDING_IN' : 'PENDING_OUT',
        friendshipId: match.id,
      }
    }
    return { status: 'NONE', friendshipId: null }
  }, [activeFriendships])

  const sendFriendRequest = useCallback(async (userId: string) => {
    if (!currentUserId || busyId) return false
    setBusyId(userId)
    try {
      const saved = await apiPost<ApiFriendship>('/friends/requests', { addresseeId: userId })
      setFriendships(current => [saved, ...current.filter(item => item.id !== saved.id)])
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to send friend request')
      return false
    } finally {
      setBusyId(null)
    }
  }, [currentUserId, busyId])

  const acceptRequest = useCallback(async (friendshipId: string) => {
    if (!currentUserId || busyId) return false
    setBusyId(friendshipId)
    try {
      const saved = await apiPost<ApiFriendship>(`/friends/requests/${friendshipId}/accept`, {})
      setFriendships(current => [saved, ...current.filter(item => item.id !== saved.id)])
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to accept friend request')
      return false
    } finally {
      setBusyId(null)
    }
  }, [currentUserId, busyId])

  const declineRequest = useCallback(async (friendshipId: string) => {
    if (!currentUserId || busyId) return false
    setBusyId(friendshipId)
    try {
      await apiPost<ApiFriendship>(`/friends/requests/${friendshipId}/decline`, {})
      setFriendships(current => current.filter(item => item.id !== friendshipId))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to decline friend request')
      return false
    } finally {
      setBusyId(null)
    }
  }, [currentUserId, busyId])

  const unfriend = useCallback(async (friendshipId: string) => {
    if (!currentUserId || busyId) return false
    setBusyId(friendshipId)
    try {
      await apiDelete(`/friends/${friendshipId}`)
      setFriendships(current => current.filter(item => item.id !== friendshipId))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove friend')
      return false
    } finally {
      setBusyId(null)
    }
  }, [currentUserId, busyId])

  const acceptedFriends = useMemo(
    () => activeFriendships.filter(item => item.status === 'ACCEPTED'),
    [activeFriendships],
  )

  const incomingRequests = useMemo(
    () => activeFriendships.filter(item => item.status === 'PENDING' && item.incoming),
    [activeFriendships],
  )

  return {
    friendships: activeFriendships,
    acceptedFriends,
    incomingRequests,
    getRelationship,
    sendFriendRequest,
    acceptRequest,
    declineRequest,
    unfriend,
    busyId,
    error,
    reload,
  }
}
