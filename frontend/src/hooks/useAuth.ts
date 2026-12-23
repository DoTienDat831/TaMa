import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  apiGet,
  apiPost,
  apiPut,
  clearAuthToken,
  getAuthToken,
  onUnauthorized,
  setAuthToken,
  type ApiLoginResponse,
  type ApiUser,
  type ApiWorkspace,
} from '../api/client'

export function useAuth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [isRegistering, setIsRegistering] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isRestoring, setIsRestoring] = useState(() => Boolean(getAuthToken()))
  const [user, setUser] = useState<ApiUser | null>(null)
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const signOut = useCallback(() => {
    clearAuthToken()
    setIsAuthenticated(false)
    setUser(null)
    setWorkspaceId(null)
    setPassword('')
    setError('')
  }, [])

  const establishSession = useCallback(async (account: ApiUser) => {
    const workspaces = await apiGet<ApiWorkspace[]>(`/workspaces/by-user/${account.id}`)
    let workspace = workspaces[0]
    if (!workspace) {
      workspace = await apiPost<ApiWorkspace>('/workspaces', {
        name: `${account.fullName}'s workspace`,
        createdByUserId: account.id,
      })
    }
    setUser(account)
    setWorkspaceId(workspace.id)
    setIsAuthenticated(true)
    setPassword('')
    setError('')
  }, [])

  useEffect(() => onUnauthorized(signOut), [signOut])

  useEffect(() => {
    if (!getAuthToken()) return
    let active = true
    void apiGet<ApiUser>('/auth/me')
      .then(account => active ? establishSession(account) : undefined)
      .catch(() => {
        if (active) clearAuthToken()
      })
      .finally(() => {
        if (active) setIsRestoring(false)
      })
    return () => { active = false }
  }, [establishSession])

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      if (isRegistering) {
        await apiPost<ApiUser>('/users', { email, password, fullName })
      }
      const result = await apiPost<ApiLoginResponse>('/auth/login', { email, password })
      setAuthToken(result.token, rememberMe)
      await establishSession(result.user)
    } catch (cause) {
      clearAuthToken()
      setError(cause instanceof Error ? cause.message : 'Unable to connect to the server')
    } finally {
      setIsLoading(false)
    }
  }

  const updateProfile = useCallback(async (payload: {
    fullName?: string
    avatarUrl?: string | null
    clearAvatar?: boolean
  }) => {
    const updated = await apiPut<ApiUser>('/users/me/profile', payload)
    setUser(updated)
    return updated
  }, [])

  return {
    email, setEmail, password, setPassword, fullName, setFullName,
    rememberMe, setRememberMe, isRegistering, setIsRegistering,
    isAuthenticated, isRestoring, user, workspaceId,
    error, isLoading, signIn, signOut, updateProfile,
  }
}
