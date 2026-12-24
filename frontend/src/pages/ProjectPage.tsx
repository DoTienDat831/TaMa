import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, FileText, LayoutList, LogOut, MessageSquare, Plus, RotateCcw, Search, Trash2, UserPlus, X } from 'lucide-react'
import { apiGet, type ApiFriendship, type ApiProject, type ApiProjectMember, type ApiUser, type ApiUserSummary } from '../api/client'
import type { Task, TaskFormPayload } from '../hooks/useTasks'
import TaskList from '../components/TaskList'
import TaskFormModal from '../components/TaskFormModal'
import ConfirmDialog from '../components/ConfirmDialog'
import ProjectDocumentsTab from '../components/ProjectDocumentsTab'
import ProjectGroupChatTab from '../components/ProjectGroupChatTab'
import UserAvatar from '../components/UserAvatar'
import { useProjectPage } from '../hooks/useProjectPage'
import { useProjectMembers, type ProjectRole } from '../hooks/useProjectMembers'
import '../styles/tasks.css'
import '../styles/project.css'

type ProjectTab = 'TASKS' | 'DOCUMENTS' | 'CHAT'

type Props = {
  project: ApiProject
  projects: ApiProject[]
  currentUser: ApiUser | null
  tasks: Task[]
  friends: ApiFriendship[]
  search: string
  compact?: boolean
  onToggleTask: (id: string) => void
  onDeleteTask: (id: string) => void | Promise<void>
  onEditTask: (id: string, payload: TaskFormPayload) => boolean | Promise<boolean>
  onAddTask: (defaultProjectId: string, defaultAssigneeId?: string | null) => void
  onFinishProject: (projectId: string) => boolean | Promise<boolean>
  onReopenProject: (projectId: string) => boolean | Promise<boolean>
  onDeleteProject: (projectId: string) => boolean | Promise<boolean>
  onLeaveProject: () => void | Promise<void>
}

export default function ProjectPage({
  project,
  projects,
  currentUser,
  tasks,
  friends,
  search,
  compact = false,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  onAddTask,
  onFinishProject,
  onReopenProject,
  onDeleteProject,
  onLeaveProject,
}: Props) {
  const projectTasks = useProjectPage(project.id, tasks, search)
  const {
    members,
    addMember,
    updateMemberRole,
    removeMember,
    leaveProject,
    busyId,
    error: memberError,
  } = useProjectMembers(project.id)

  const [activeTab, setActiveTab] = useState<ProjectTab>('TASKS')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [showAddMember, setShowAddMember] = useState(false)
  const [inviteRole, setInviteRole] = useState<ProjectRole>('STAFF')
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [confirmReopen, setConfirmReopen] = useState(false)
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [removingMember, setRemovingMember] = useState<ApiProjectMember | null>(null)
  const [memberSearch, setMemberSearch] = useState('')
  const [searchResults, setSearchResults] = useState<ApiUserSummary[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!showAddMember) return
    const trimmed = memberSearch.trim()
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
  }, [showAddMember, memberSearch])

  const acceptedMembers = useMemo(
    () => members.filter(m => m.status === 'ACCEPTED'),
    [members],
  )
  const memberById = useMemo(() => new Map(members.map(m => [m.userId, m])), [members])

  const visibleTasks = useMemo(() => {
    if (assigneeFilter === 'ALL') return projectTasks
    if (assigneeFilter === 'UNASSIGNED') return projectTasks.filter(t => !t.assigneeId)
    return projectTasks.filter(t => t.assigneeId === assigneeFilter)
  }, [projectTasks, assigneeFilter])

  const completedCount = projectTasks.filter(t => t.done).length
  const openCount = projectTasks.length - completedCount
  const unassignedCount = projectTasks.filter(t => !t.assigneeId).length
  const isFinished = project.status === 'COMPLETED'

  const isProjectCreator = Boolean(currentUser && project.createdByUserId === currentUser.id)
  const myMemberRecord = members.find(m => m.userId === currentUser?.id)
  const isOwner = isProjectCreator || myMemberRecord?.role === 'OWNER'

  const friendCandidates = useMemo(
    () => friends.map(f => f.peer).filter(peer => !memberById.has(peer.id)),
    [friends, memberById],
  )

  const activeSearchResults = memberSearch.trim() ? searchResults : []

  const handleAddMember = async (userId: string) => {
    await addMember(userId, inviteRole)
  }

  return (
    <section className="page-content tasks-page project-page">
      <div className="page-header">
        <div>
          <div className="project-title-row">
            <h1>{project.name}</h1>
            {isFinished && (
              <span className="finished-status-pill">
                <CheckCircle2 size={12} />
                <span>Finished</span>
              </span>
            )}
          </div>
          {project.description && <p>{project.description}</p>}
        </div>

        <div className="project-header-actions">
          {!isProjectCreator && (
            <button
              type="button"
              className="calendar-switch project-danger-btn"
              onClick={() => setConfirmLeave(true)}
            >
              <LogOut size={14} />
              <span>Leave project</span>
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              className="calendar-switch project-danger-btn"
              onClick={() => setConfirmDeleteProject(true)}
            >
              <Trash2 size={14} />
              <span>Delete project</span>
            </button>
          )}

          {isFinished ? (
            isOwner && (
              <button
                type="button"
                className="calendar-switch project-member-btn"
                onClick={() => setConfirmReopen(true)}
              >
                <RotateCcw size={14} />
                <span>Reopen project</span>
              </button>
            )
          ) : (
            <>
              {isOwner && (
                <button
                  type="button"
                  className="calendar-switch project-finish-btn"
                  onClick={() => setConfirmFinish(true)}
                >
                  <CheckCircle2 size={14} />
                  <span>Finish project</span>
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  className="calendar-switch project-member-btn"
                  onClick={() => { setMemberSearch(''); setInviteRole('STAFF'); setShowAddMember(true) }}
                >
                  <UserPlus size={14} />
                  <span>Add member</span>
                </button>
              )}
              <button
                className="primary-button"
                onClick={() => onAddTask(project.id, assigneeFilter !== 'ALL' && assigneeFilter !== 'UNASSIGNED' ? assigneeFilter : null)}
              >
                ＋ Add task
              </button>
            </>
          )}
        </div>
      </div>

      {memberError && <p className="api-error" role="alert">{memberError}</p>}

      <div className="task-summary">
        <div>
          <strong>{projectTasks.length}</strong>
          <span>Total tasks</span>
        </div>
        <div>
          <strong>{completedCount}</strong>
          <span>Completed</span>
        </div>
        <div>
          <strong>{unassignedCount}</strong>
          <span>Unassigned</span>
        </div>
        <div>
          <strong>{acceptedMembers.length}</strong>
          <span>Members</span>
        </div>
      </div>

      <div className="task-tabs page-task-tabs project-subtabs">
        <button
          type="button"
          className={activeTab === 'TASKS' ? 'selected' : ''}
          onClick={() => setActiveTab('TASKS')}
        >
          <LayoutList size={14} />
          <span>Tasks</span>
          <span>{projectTasks.length}</span>
        </button>

        <button
          type="button"
          className={activeTab === 'DOCUMENTS' ? 'selected' : ''}
          onClick={() => setActiveTab('DOCUMENTS')}
        >
          <FileText size={14} />
          <span>Documents</span>
        </button>

        {acceptedMembers.length > 1 && (
          <button
            type="button"
            className={activeTab === 'CHAT' ? 'selected' : ''}
            onClick={() => setActiveTab('CHAT')}
          >
            <MessageSquare size={14} />
            <span>Group Chat</span>
            <span>{acceptedMembers.length}</span>
          </button>
        )}
      </div>

      {activeTab === 'DOCUMENTS' ? (
        <ProjectDocumentsTab
          projectId={project.id}
          projectOwnerId={project.createdByUserId}
          currentUser={currentUser}
          readOnly={isFinished}
        />
      ) : activeTab === 'CHAT' && acceptedMembers.length > 1 && currentUser ? (
        <ProjectGroupChatTab
          projectId={project.id}
          projectName={project.name}
          memberCount={acceptedMembers.length}
          currentUserId={currentUser.id}
        />
      ) : (
        <>
          <section className="panel project-members-panel">
            <div className="panel-heading">
              <div>
                <h2>Team &amp; Assignments</h2>
              </div>
              {isOwner && !isFinished && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => { setMemberSearch(''); setInviteRole('STAFF'); setShowAddMember(true) }}
                >
                  + Add member
                </button>
              )}
            </div>

        <div className="member-chips">
          <button
            type="button"
            className={`member-chip ${assigneeFilter === 'ALL' ? 'is-selected' : ''}`}
            onClick={() => setAssigneeFilter('ALL')}
          >
            <strong>All members</strong>
            <span className="member-task-count">{projectTasks.length}</span>
          </button>

          <button
            type="button"
            className={`member-chip ${assigneeFilter === 'UNASSIGNED' ? 'is-selected' : ''}`}
            onClick={() => setAssigneeFilter('UNASSIGNED')}
          >
            <strong>Unassigned</strong>
            <span className="member-task-count">{unassignedCount}</span>
          </button>

          {members.map(member => {
            const isPending = member.status === 'PENDING'
            const isCreatorRow = member.userId === project.createdByUserId
            const assignedCount = projectTasks.filter(t => t.assigneeId === member.userId).length
            const isSelected = assigneeFilter === member.userId
            const isMemberOwner = member.role === 'OWNER'
            return (
              <div
                key={member.userId}
                className={`member-chip ${isSelected ? 'is-selected' : ''} ${isPending ? 'is-pending' : ''}`}
              >
                <button
                  type="button"
                  className="member-chip-main"
                  disabled={isPending}
                  onClick={() => setAssigneeFilter(isSelected ? 'ALL' : member.userId)}
                  title={`${member.fullName} (${member.email})`}
                >
                  <UserAvatar fullName={member.fullName} avatarUrl={member.avatarUrl} className="member-chip-avatar" />
                  <span className="member-chip-name">
                    <strong>{member.fullName}</strong>
                    {isPending ? (
                      <em className="member-pending-tag">Invited · {isMemberOwner ? 'Owner' : 'Staff'}</em>
                    ) : (
                      <em className={`member-role-tag ${isMemberOwner ? '' : 'is-staff'}`}>
                        {isMemberOwner ? 'Owner' : 'Staff'}
                      </em>
                    )}
                  </span>
                  {!isPending && <span className="member-task-count">{assignedCount}</span>}
                </button>

                {isOwner && !isCreatorRow && !isPending && !isFinished && (
                  <select
                    className="member-role-select"
                    aria-label={`Change role for ${member.fullName}`}
                    value={isMemberOwner ? 'OWNER' : 'STAFF'}
                    disabled={busyId === member.userId}
                    onChange={event => void updateMemberRole(member.userId, event.target.value as ProjectRole)}
                  >
                    <option value="STAFF">Staff</option>
                    <option value="OWNER">Owner</option>
                  </select>
                )}

                {!isPending && !isFinished && (
                  <button
                    type="button"
                    className="member-chip-assign"
                    title={`Assign a task to ${member.fullName}`}
                    aria-label={`Assign task to ${member.fullName}`}
                    onClick={() => onAddTask(project.id, member.userId)}
                  >
                    <Plus size={12} />
                  </button>
                )}

                {isOwner && !isCreatorRow && (
                  <button
                    type="button"
                    className="member-chip-remove"
                    title={isPending ? `Cancel invitation for ${member.fullName}` : `Remove ${member.fullName}`}
                    aria-label={isPending ? `Cancel invitation for ${member.fullName}` : `Remove ${member.fullName} from project`}
                    disabled={busyId === member.userId}
                    onClick={() => setRemovingMember(member)}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="panel task-page-list project-tasks-panel">
        <div className="panel-heading">
          <div>
            <h2>
              {assigneeFilter === 'ALL'
                ? 'Project tasks'
                : assigneeFilter === 'UNASSIGNED'
                  ? 'Unassigned tasks'
                  : `Tasks for ${members.find(m => m.userId === assigneeFilter)?.fullName ?? 'member'}`}
            </h2>
            <p>{visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}</p>
          </div>
        </div>

        <TaskList
          tasks={visibleTasks}
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
          onEdit={setEditingTask}
          search={search}
          compact={compact}
        />
      </section>
        </>
      )}

      {editingTask && (
        <TaskFormModal
          mode="edit"
          projects={projects}
          initialTask={editingTask}
          onClose={() => setEditingTask(null)}
          onSubmit={payload => onEditTask(editingTask.id, payload)}
        />
      )}

      {showAddMember && (
        <div className="modal-backdrop" onClick={() => setShowAddMember(false)}>
          <div className="add-modal add-member-modal" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close modal" onClick={() => setShowAddMember(false)}>×</button>
            <h2>Invite member to {project.name}</h2>

            <div className="invite-role-row">
              <label htmlFor="invite-role-select">Role</label>
              <select
                id="invite-role-select"
                value={inviteRole}
                onChange={event => setInviteRole(event.target.value as ProjectRole)}
              >
                <option value="STAFF">Staff (can work on tasks &amp; docs, cannot finish/delete project)</option>
                <option value="OWNER">Owner (full permissions including finish &amp; delete project)</option>
              </select>
            </div>

            <div className="member-search-box">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                autoFocus
                placeholder="Search user by name or email..."
                value={memberSearch}
                onChange={event => setMemberSearch(event.target.value)}
              />
            </div>

            {memberSearch.trim() ? (
              <div className="member-picker-list">
                {searching && <p className="member-picker-empty">Searching…</p>}
                {!searching && activeSearchResults.length === 0 && (
                  <p className="member-picker-empty">No matching users found.</p>
                )}
                {activeSearchResults.map(person => {
                  const existing = memberById.get(person.id)
                  return (
                    <div key={person.id} className="member-picker-row">
                      <UserAvatar fullName={person.fullName} avatarUrl={person.avatarUrl} className="chat-avatar" />
                      <div className="member-picker-info">
                        <strong>{person.fullName}</strong>
                        <span>{person.email}</span>
                      </div>
                      {existing?.status === 'ACCEPTED' ? (
                        <span className="friend-chip-label is-friend">Member</span>
                      ) : existing?.status === 'PENDING' ? (
                        <span className="friend-chip-label">Invited</span>
                      ) : (
                        <button
                          type="button"
                          className="friend-chip-btn is-accept"
                          disabled={busyId === person.id}
                          onClick={() => void handleAddMember(person.id)}
                        >
                          <UserPlus size={12} />
                          <span>Invite</span>
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="member-picker-list">
                {friendCandidates.length > 0 && (
                  <div className="member-picker-heading">YOUR FRIENDS</div>
                )}
                {friendCandidates.length === 0 && (
                  <p className="member-picker-empty">Type a name or email above to invite someone to this project.</p>
                )}
                {friendCandidates.map(person => (
                  <div key={person.id} className="member-picker-row">
                    <UserAvatar fullName={person.fullName} avatarUrl={person.avatarUrl} className="chat-avatar" />
                    <div className="member-picker-info">
                      <strong>{person.fullName}</strong>
                      <span>{person.email}</span>
                    </div>
                    <button
                      type="button"
                      className="friend-chip-btn is-accept"
                      disabled={busyId === person.id}
                      onClick={() => void handleAddMember(person.id)}
                    >
                      <UserPlus size={12} />
                      <span>Invite</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmFinish}
        title={`Finish “${project.name}”?`}
        message={
          openCount > 0
            ? `There ${openCount === 1 ? 'is still 1 incomplete task' : `are still ${openCount} incomplete tasks`}. Finishing will move this project to Finished Projects.`
            : `All tasks in “${project.name}” are done! Move this project to Finished Projects?`
        }
        confirmLabel="Finish project"
        tone="success"
        onCancel={() => setConfirmFinish(false)}
        onConfirm={async () => {
          setConfirmFinish(false)
          await onFinishProject(project.id)
        }}
      />

      <ConfirmDialog
        open={confirmReopen}
        title={`Reopen “${project.name}”?`}
        message="This project will be moved back to your active projects list."
        confirmLabel="Reopen project"
        tone="primary"
        onCancel={() => setConfirmReopen(false)}
        onConfirm={async () => {
          setConfirmReopen(false)
          await onReopenProject(project.id)
        }}
      />

      <ConfirmDialog
        open={confirmDeleteProject}
        title={`Delete “${project.name}”?`}
        message="This project will be archived and removed from your active and finished project lists."
        confirmLabel="Delete project"
        tone="danger"
        onCancel={() => setConfirmDeleteProject(false)}
        onConfirm={async () => {
          setConfirmDeleteProject(false)
          await onDeleteProject(project.id)
        }}
      />

      <ConfirmDialog
        open={confirmLeave}
        title={`Leave “${project.name}”?`}
        message="You will no longer see this project, its tasks, documents, or group chat."
        confirmLabel="Leave project"
        tone="danger"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={async () => {
          setConfirmLeave(false)
          const ok = await leaveProject()
          if (ok) await onLeaveProject()
        }}
      />

      <ConfirmDialog
        open={Boolean(removingMember)}
        title={removingMember?.status === 'PENDING' ? 'Cancel invitation?' : 'Remove member?'}
        message={
          removingMember
            ? removingMember.status === 'PENDING'
              ? `Cancel the pending invitation for ${removingMember.fullName}?`
              : `Remove ${removingMember.fullName} from “${project.name}”?`
            : ''
        }
        confirmLabel={removingMember?.status === 'PENDING' ? 'Cancel invite' : 'Remove'}
        tone="danger"
        onCancel={() => setRemovingMember(null)}
        onConfirm={async () => {
          if (removingMember) {
            await removeMember(removingMember.userId)
            if (assigneeFilter === removingMember.userId) setAssigneeFilter('ALL')
          }
          setRemovingMember(null)
        }}
      />
    </section>
  )
}
