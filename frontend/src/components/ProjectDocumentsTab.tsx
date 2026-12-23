import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Download, FileText, Image as ImageIcon, Paperclip, Send, Trash2, X } from 'lucide-react'
import {
  apiDelete,
  apiFetchBlob,
  apiGet,
  apiPostForm,
  type ApiProjectPost,
  type ApiUser,
} from '../api/client'
import UserAvatar from './UserAvatar'
import ConfirmDialog from './ConfirmDialog'

type Props = {
  projectId: string
  projectOwnerId: string | null
  currentUser: ApiUser | null
  readOnly?: boolean
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileExtLabel(fileName: string | null): string {
  if (!fileName) return 'FILE'
  const dot = fileName.lastIndexOf('.')
  if (dot < 0) return 'FILE'
  return fileName.slice(dot + 1).toUpperCase().slice(0, 5)
}

function AuthenticatedPostImage({ projectId, postId, alt }: { projectId: string; postId: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void apiFetchBlob(`/projects/${projectId}/posts/${postId}/file`)
      .then(blob => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => undefined)
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [projectId, postId])

  if (!src) return <div className="post-image-loading">Loading image…</div>

  return (
    <>
      <button type="button" className="post-image-btn" onClick={() => setExpanded(true)}>
        <img src={src} alt={alt} className="post-image" />
      </button>
      {expanded && (
        <div className="modal-backdrop" onClick={() => setExpanded(false)}>
          <div className="image-lightbox" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close lightbox-close" onClick={() => setExpanded(false)}>×</button>
            <img src={src} alt={alt} />
          </div>
        </div>
      )}
    </>
  )
}

export default function ProjectDocumentsTab({
  projectId,
  projectOwnerId,
  currentUser,
  readOnly = false,
}: Props) {
  const [posts, setPosts] = useState<ApiProjectPost[]>([])
  const [content, setContent] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [deletingPost, setDeletingPost] = useState<ApiProjectPost | null>(null)

  const photoInputRef = useRef<HTMLInputElement>(null)
  const docInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    void apiGet<ApiProjectPost[]>(`/projects/${projectId}/posts`)
      .then(rows => {
        if (active) {
          setPosts(rows)
          setError('')
        }
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load documents')
      })
    return () => { active = false }
  }, [projectId])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFilePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return
    if (file.size > 12 * 1024 * 1024) {
      setError('File size must be at most 12 MB.')
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setError('')
    setSelectedFile(file)
    setPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null)
  }

  const clearSelectedFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(null)
    setPreviewUrl(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if ((!content.trim() && !selectedFile) || submitting) return
    setSubmitting(true)
    setError('')
    try {
      const formData = new FormData()
      if (content.trim()) formData.append('content', content.trim())
      if (selectedFile) formData.append('file', selectedFile)
      const created = await apiPostForm<ApiProjectPost>(`/projects/${projectId}/posts`, formData)
      setPosts(current => [created, ...current])
      setContent('')
      clearSelectedFile()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to publish update')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownload = async (post: ApiProjectPost) => {
    try {
      const blob = await apiFetchBlob(`/projects/${projectId}/posts/${post.id}/file`)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = post.fileName || 'download'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to download file')
    }
  }

  const handleDelete = async (post: ApiProjectPost) => {
    try {
      await apiDelete(`/projects/${projectId}/posts/${post.id}`)
      setPosts(current => current.filter(item => item.id !== post.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete post')
    }
  }

  return (
    <div className="project-docs-feed">
      {error && <p className="api-error" role="alert">{error}</p>}

      {!readOnly && (
        <form className="panel doc-composer" onSubmit={event => void handleSubmit(event)}>
          <div className="doc-composer-top">
            <UserAvatar
              fullName={currentUser?.fullName}
              avatarUrl={currentUser?.avatarUrl}
              className="chat-avatar"
            />
            <textarea
              rows={3}
              placeholder="Share a progress update, report, or attach files (PDF, Word, images)..."
              value={content}
              onChange={event => setContent(event.target.value)}
            />
          </div>

          {selectedFile && (
            <div className="doc-draft-attachment">
              {previewUrl ? (
                <div className="doc-draft-preview">
                  <img src={previewUrl} alt={selectedFile.name} />
                  <button
                    type="button"
                    className="doc-draft-remove"
                    aria-label="Remove attachment"
                    onClick={clearSelectedFile}
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div className="doc-file-chip">
                  <FileText size={16} aria-hidden="true" />
                  <div className="doc-file-chip-info">
                    <strong>{selectedFile.name}</strong>
                    <span>{formatBytes(selectedFile.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="doc-draft-remove-inline"
                    aria-label="Remove attachment"
                    onClick={clearSelectedFile}
                  >
                    <X size={13} />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="doc-composer-actions">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="sr-only-input"
              onChange={handleFilePick}
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.zip"
              className="sr-only-input"
              onChange={handleFilePick}
            />

            <div className="doc-attach-buttons">
              <button
                type="button"
                className="doc-attach-btn"
                onClick={() => photoInputRef.current?.click()}
              >
                <ImageIcon size={15} />
                <span>Photo</span>
              </button>
              <button
                type="button"
                className="doc-attach-btn"
                onClick={() => docInputRef.current?.click()}
              >
                <Paperclip size={15} />
                <span>Document (PDF, Word…)</span>
              </button>
            </div>

            <button
              type="submit"
              className="primary-button doc-post-btn"
              disabled={(!content.trim() && !selectedFile) || submitting}
            >
              <Send size={13} />
              <span>{submitting ? 'Posting…' : 'Post'}</span>
            </button>
          </div>
        </form>
      )}

      {posts.length === 0 ? (
        <section className="panel finished-empty-panel">
          <div className="empty-tasks">
            No progress updates or documents shared in this project yet.
          </div>
        </section>
      ) : (
        <div className="doc-post-list">
          {posts.map(post => {
            const canDelete = Boolean(
              currentUser &&
              (currentUser.id === post.author.id || currentUser.id === projectOwnerId),
            )
            return (
              <article key={post.id} className="panel doc-post-card">
                <header className="doc-post-header">
                  <UserAvatar
                    fullName={post.author.fullName}
                    avatarUrl={post.author.avatarUrl}
                    className="chat-avatar"
                  />
                  <div className="doc-post-author">
                    <strong>{post.author.fullName}</strong>
                    <time>
                      {new Date(post.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      className="row-more task-delete"
                      title="Delete post"
                      aria-label="Delete post"
                      onClick={() => setDeletingPost(post)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </header>

                {post.content && <p className="doc-post-content">{post.content}</p>}

                {post.hasFile && post.isImage && (
                  <div className="doc-post-media">
                    <AuthenticatedPostImage
                      projectId={projectId}
                      postId={post.id}
                      alt={post.fileName || 'Progress image'}
                    />
                    <div className="doc-media-footer">
                      <span>{post.fileName} · {formatBytes(post.fileSize)}</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => void handleDownload(post)}
                      >
                        Download
                      </button>
                    </div>
                  </div>
                )}

                {post.hasFile && !post.isImage && (
                  <div className="doc-file-card">
                    <span className="doc-ext-badge">{fileExtLabel(post.fileName)}</span>
                    <div className="doc-file-card-info">
                      <strong>{post.fileName}</strong>
                      <span>{formatBytes(post.fileSize)}</span>
                    </div>
                    <button
                      type="button"
                      className="notif-btn notif-btn-secondary"
                      onClick={() => void handleDownload(post)}
                    >
                      <Download size={13} />
                      <span>Download</span>
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingPost)}
        title="Delete post?"
        message="Are you sure you want to delete this update and its attached file?"
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeletingPost(null)}
        onConfirm={async () => {
          if (deletingPost) await handleDelete(deletingPost)
          setDeletingPost(null)
        }}
      />
    </div>
  )
}
