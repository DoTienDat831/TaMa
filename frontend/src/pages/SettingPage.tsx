import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, LogOut, Trash2 } from 'lucide-react'
import type { ApiUser } from '../api/client'
import type { useSettings } from '../hooks/useSettings'
import UserAvatar from '../components/UserAvatar'
import '../styles/settings.css'

type Props = {
  user: ApiUser | null
  settings: ReturnType<typeof useSettings>
  onUpdateProfile: (payload: {
    fullName?: string
    avatarUrl?: string | null
    clearAvatar?: boolean
  }) => Promise<ApiUser>
  onLogout: () => void
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Unable to read image file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Unsupported image format'))
      img.onload = () => {
        const maxSize = 240
        const side = Math.min(img.width, img.height)
        const sx = Math.floor((img.width - side) / 2)
        const sy = Math.floor((img.height - side) / 2)
        const canvas = document.createElement('canvas')
        canvas.width = maxSize
        canvas.height = maxSize
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas is not available'))
          return
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function SettingPage({ user, settings, onUpdateProfile, onLogout }: Props) {
  const {
    notificationsEnabled,
    setNotificationsEnabled,
    compactTasks,
    setCompactTasks,
  } = settings

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarUrlInput, setAvatarUrlInput] = useState('')
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setProfileError('Please select an image file (PNG, JPG, WebP, GIF).')
      return
    }
    setSavingAvatar(true)
    setProfileError('')
    setProfileMessage('')
    try {
      const dataUrl = await compressImageToDataUrl(file)
      await onUpdateProfile({ avatarUrl: dataUrl })
      setProfileMessage('Avatar updated.')
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Unable to upload avatar')
    } finally {
      setSavingAvatar(false)
    }
  }

  const handleUrlSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = avatarUrlInput.trim()
    if (!trimmed || savingAvatar) return
    setSavingAvatar(true)
    setProfileError('')
    setProfileMessage('')
    try {
      await onUpdateProfile({ avatarUrl: trimmed })
      setAvatarUrlInput('')
      setProfileMessage('Avatar updated.')
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Unable to update avatar')
    } finally {
      setSavingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    if (savingAvatar) return
    setSavingAvatar(true)
    setProfileError('')
    setProfileMessage('')
    try {
      await onUpdateProfile({ clearAvatar: true })
      setProfileMessage('Avatar removed.')
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Unable to remove avatar')
    } finally {
      setSavingAvatar(false)
    }
  }

  return (
    <section className="page-content settings-page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
        </div>
      </div>

      <section className="panel settings-card">
        <h2>Profile</h2>

        <div className="settings-profile">
          <UserAvatar
            fullName={user?.fullName}
            avatarUrl={user?.avatarUrl}
            className="avatar settings-avatar-lg"
          />
          <div>
            <strong>{user?.fullName ?? 'User'}</strong>
            <span>{user?.email ?? ''}</span>
          </div>
          <button type="button" className="settings-signout" onClick={onLogout}>
            <LogOut size={13} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>

        <div className="avatar-editor">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only-input"
            onChange={event => void handleFileChange(event)}
          />
          <div className="avatar-editor-actions">
            <button
              type="button"
              className="calendar-switch avatar-action-btn"
              disabled={savingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={13} aria-hidden="true" />
              <span>{savingAvatar ? 'Saving…' : 'Upload photo'}</span>
            </button>

            {user?.avatarUrl && (
              <button
                type="button"
                className="calendar-switch avatar-remove-btn"
                disabled={savingAvatar}
                onClick={() => void handleRemoveAvatar()}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Remove photo</span>
              </button>
            )}
          </div>

          <form className="avatar-url-form" onSubmit={event => void handleUrlSubmit(event)}>
            <input
              type="url"
              placeholder="Or paste an image URL (https://...)"
              value={avatarUrlInput}
              onChange={event => setAvatarUrlInput(event.target.value)}
            />
            <button
              type="submit"
              className="calendar-switch avatar-action-btn"
              disabled={!avatarUrlInput.trim() || savingAvatar}
            >
              Apply URL
            </button>
          </form>

          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          {profileMessage && <p className="profile-success">{profileMessage}</p>}
        </div>
      </section>

      <section className="panel settings-card">
        <h2>Preferences</h2>

        <SettingToggle
          title="Notifications"
          checked={notificationsEnabled}
          onChange={setNotificationsEnabled}
        />

        <SettingToggle
          title="Compact task list"
          checked={compactTasks}
          onChange={setCompactTasks}
        />
      </section>
    </section>
  )
}

function SettingToggle({
  title,
  checked,
  onChange,
}: {
  title: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="setting-row">
      <span>
        <strong>{title}</strong>
      </span>

      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  )
}
