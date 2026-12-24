import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiDelete, apiGet, apiPatch, apiPost, type ApiProjectMember } from '../api/client'

export type ProjectRole = 'OWNER' | 'STAFF'

export function useProjectMembers(projectId: string | null) {
  const [members, setMembers] = useState<ApiProjectMember[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!projectId) return
    try {
      const rows = await apiGet<ApiProjectMember[]>(`/projects/${projectId}/members`)
      setMembers(rows)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load project members')
    }
  }, [projectId])

  useEffect(() => {
    if (!projectId) return
    let active = true
    void apiGet<ApiProjectMember[]>(`/projects/${projectId}/members`)
      .then(rows => {
        if (active) {
          setMembers(rows)
          setError('')
        }
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load project members')
      })
    return () => { active = false }
  }, [projectId])

  const addMember = useCallback(async (userId: string, role: ProjectRole = 'STAFF') => {
    if (!projectId || busyId) return false
    setBusyId(userId)
    try {
      const added = await apiPost<ApiProjectMember>(`/projects/${projectId}/members`, { userId, role })
      setMembers(current => [...current.filter(m => m.userId !== added.userId), added])
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add member')
      return false
    } finally {
      setBusyId(null)
    }
  }, [projectId, busyId])

  const updateMemberRole = useCallback(async (userId: string, role: ProjectRole) => {
    if (!projectId || busyId) return false
    setBusyId(userId)
    try {
      const updated = await apiPatch<ApiProjectMember>(`/projects/${projectId}/members/${userId}/role`, { role })
      setMembers(current => current.map(m => (m.userId === userId ? updated : m)))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update role')
      return false
    } finally {
      setBusyId(null)
    }
  }, [projectId, busyId])

  const removeMember = useCallback(async (userId: string) => {
    if (!projectId || busyId) return false
    setBusyId(userId)
    try {
      await apiDelete(`/projects/${projectId}/members/${userId}`)
      setMembers(current => current.filter(m => m.userId !== userId))
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove member')
      return false
    } finally {
      setBusyId(null)
    }
  }, [projectId, busyId])

  const leaveProject = useCallback(async () => {
    if (!projectId || busyId) return false
    setBusyId('leave')
    try {
      await apiPost<void>(`/projects/${projectId}/leave`, {})
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to leave project')
      return false
    } finally {
      setBusyId(null)
    }
  }, [projectId, busyId])

  const activeMembers = useMemo(
    () => (projectId ? members : []),
    [projectId, members],
  )

  return {
    members: activeMembers,
    addMember,
    updateMemberRole,
    removeMember,
    leaveProject,
    busyId,
    error,
    reload,
  }
}
