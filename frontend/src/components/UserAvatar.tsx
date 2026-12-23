import { useState } from 'react'
import { getUserInitials } from '../utils/dateTime'

type Props = {
  fullName?: string | null
  avatarUrl?: string | null
  className?: string
}

export default function UserAvatar({ fullName, avatarUrl, className = 'avatar' }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = Boolean(avatarUrl && avatarUrl !== failedUrl)

  return (
    <span className={`${className} user-avatar-root`}>
      {showImage ? (
        <img
          src={avatarUrl!}
          alt={fullName ?? 'User'}
          className="user-avatar-img"
          onError={() => setFailedUrl(avatarUrl ?? null)}
        />
      ) : (
        getUserInitials(fullName)
      )}
    </span>
  )
}
