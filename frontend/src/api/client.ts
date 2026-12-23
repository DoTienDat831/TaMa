const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api').replace(/\/$/, '')
const AUTH_TOKEN_KEY = 'tama_auth_token'
const unauthorizedListeners = new Set<() => void>()

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) ?? window.sessionStorage.getItem(AUTH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string, remember: boolean): void {
  clearAuthToken()
  try {
    const storage = remember ? window.localStorage : window.sessionStorage
    storage.setItem(AUTH_TOKEN_KEY, token)
  } catch { /* Ignore storage errors in restricted browser modes. */ }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  } catch { /* Ignore storage errors in restricted browser modes. */ }
}

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  })

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAuthToken()
      unauthorizedListeners.forEach(listener => listener())
    }
    const payload = await response.json().catch(() => null) as { message?: string } | null
    throw new Error(payload?.message ?? `Request failed (${response.status})`)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const apiGet = <T>(path: string) => apiRequest<T>(path)

export const apiPost = <T>(path: string, body: unknown) => apiRequest<T>(path, {
  method: 'POST',
  body: JSON.stringify(body),
})

export const apiPut = <T>(path: string, body: unknown) => apiRequest<T>(path, {
  method: 'PUT',
  body: JSON.stringify(body),
})

export const apiPatch = <T>(path: string, body?: unknown) => apiRequest<T>(path, {
  method: 'PATCH',
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

export const apiDelete = (path: string) => apiRequest<void>(path, { method: 'DELETE' })

export async function apiPostForm<T>(path: string, formData: FormData): Promise<T> {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAuthToken()
      unauthorizedListeners.forEach(listener => listener())
    }
    const payload = await response.json().catch(() => null) as { message?: string } | null
    throw new Error(payload?.message ?? `Request failed (${response.status})`)
  }
  return response.json() as Promise<T>
}

export async function apiFetchBlob(path: string): Promise<Blob> {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAuthToken()
      unauthorizedListeners.forEach(listener => listener())
    }
    throw new Error(`Unable to load attachment (${response.status})`)
  }
  return response.blob()
}

export type ApiUser = {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
  createdAt: string
}

export type ApiLoginResponse = {
  token: string
  user: ApiUser
}

export type ApiWorkspace = { id: string; name: string; createdAt: string }

export type ApiProject = {
  id: string
  workspaceId: string
  name: string
  description: string | null
  color: string | null
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'
  createdByUserId: string | null
  createdByName: string | null
}

export type ApiTask = {
  id: string
  workspaceId: string
  projectId: string | null
  projectName: string | null
  title: string
  description: string | null
  dueAt: string | null
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  color: string | null
  createdByUserId: string
  assigneeId: string | null
  assigneeName: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export type ApiCalendarEvent = {
  id: string
  workspaceId: string
  title: string
  description: string | null
  startAt: string
  endAt: string
  location: string | null
  color: string | null
}

export type ApiUserPreference = {
  userId: string
  notificationsEnabled: boolean
  compactTasks: boolean
  timezone: string
}

export type ApiUserSummary = {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
}

export type ApiMessage = {
  id: string
  senderId: string
  recipientId: string
  content: string
  readAt: string | null
  createdAt: string
}

export type ApiConversationSummary = {
  peer: ApiUserSummary
  lastMessage: string
  lastMessageAt: string
  unreadCount: number
}

export type ApiFriendshipStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED'

export type ApiFriendship = {
  id: string
  peer: ApiUserSummary
  status: ApiFriendshipStatus
  incoming: boolean
  createdAt: string
  updatedAt: string
}

export type ApiNotificationType =
  | 'FRIEND_REQUEST'
  | 'FRIEND_ACCEPTED'
  | 'NEW_MESSAGE'
  | 'PROJECT_INVITE'
  | 'PROJECT_ACCEPTED'
  | 'TASK_ASSIGNED'
  | 'PROJECT_MESSAGE'

export type ApiProjectMemberStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED'

export type ApiProjectMember = {
  id: string
  projectId: string
  userId: string
  email: string
  fullName: string
  avatarUrl: string | null
  role: string
  status: ApiProjectMemberStatus
  joinedAt: string
}

export type ApiProjectPost = {
  id: string
  projectId: string
  author: ApiUserSummary
  content: string | null
  hasFile: boolean
  fileName: string | null
  fileType: string | null
  fileSize: number | null
  isImage: boolean
  createdAt: string
}

export type ApiProjectMessage = {
  id: string
  projectId: string
  sender: ApiUserSummary
  content: string
  createdAt: string
}

export type ApiProjectGroupChat = {
  projectId: string
  projectName: string
  projectColor: string | null
  memberCount: number
  lastMessage: string | null
  lastMessageAt: string | null
}

export type ApiNotification = {
  id: string
  type: ApiNotificationType
  title: string
  body: string
  referenceId: string | null
  actor: ApiUserSummary | null
  readAt: string | null
  createdAt: string
}
