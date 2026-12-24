import { useState } from 'react'
import Sidebar, { type NavTarget } from './components/Sidebar'
import TopBar from './components/TopBar'
import LoginPage from './components/LoginPage'
import TaskFormModal from './components/TaskFormModal'
import DashboardPage from './pages/DashboardPage'
import TasksPage from './pages/TasksPage'
import SchedulePage from './pages/SchedulePage'
import MessagesPage from './pages/MessagesPage'
import NotificationsPage from './pages/NotificationsPage'
import ProjectsPage from './pages/ProjectsPage'
import FinishedProjectsPage from './pages/FinishedProjectsPage'
import SettingPage from './pages/SettingPage'
import ProjectPage from './pages/ProjectPage'
import { useAuth } from './hooks/useAuth'
import { useSidebar } from './hooks/useSidebar'
import { useTasks, type TaskFormPayload } from './hooks/useTasks'
import { useDashboardSummary } from './hooks/useDashboardSummary'
import { useSchedule } from './hooks/useSchedule'
import { useSettings } from './hooks/useSettings'
import { useMessages } from './hooks/useMessages'
import { useFriends } from './hooks/useFriends'
import { useNotifications } from './hooks/useNotifications'
import type { ApiUserSummary } from './api/client'
import './styles/app.css'

export default function App() {
  const auth = useAuth()
  const sidebar = useSidebar()
  const taskState = useTasks(auth.user?.id ?? null, auth.workspaceId)
  const settings = useSettings(auth.user?.id ?? null)
  const dashboardSummary = useDashboardSummary(auth.workspaceId, `${taskState.tasks.length}:${taskState.completedCount}`)
  const scheduleState = useSchedule(auth.user?.id ?? null, auth.workspaceId, taskState.tasks)

  const [active, setActive] = useState<NavTarget>({ kind: 'page', page: 'Dashboard' })
  const messaging = useMessages(auth.user?.id ?? null, active.kind === 'page' && active.page === 'Messages')
  const friendsState = useFriends(auth.user?.id ?? null)
  const notificationState = useNotifications(auth.user?.id ?? null)
  const [addTaskModal, setAddTaskModal] = useState<{
    open: boolean
    defaultProjectId: string | null
    defaultAssigneeId: string | null
  }>({
    open: false,
    defaultProjectId: null,
    defaultAssigneeId: null,
  })
  const [showAddProject, setShowAddProject] = useState(false)

  const openChatWith = (peer: ApiUserSummary) => {
    messaging.selectPeer(peer)
    setActive({ kind: 'page', page: 'Messages' })
    void notificationState.reload()
  }

  const openProjectById = (projectId: string) => {
    void taskState.reload()
    setActive({ kind: 'project', projectId })
  }

  const acceptFriendAndRefresh = async (friendshipId: string) => {
    const ok = await friendsState.acceptRequest(friendshipId)
    if (ok) void notificationState.reload()
    return ok
  }

  const openAddTask = (defaultProjectId: string | null = null, defaultAssigneeId: string | null = null) => {
    setAddTaskModal({ open: true, defaultProjectId, defaultAssigneeId })
  }

  const addTask = async (payload: TaskFormPayload) => taskState.addTask(payload)

  if (auth.isRestoring) {
    return <main className="login-page"><p className="api-loading">Restoring session…</p></main>
  }

  if (!auth.isAuthenticated) {
    return (
      <LoginPage
        email={auth.email}
        setEmail={auth.setEmail}
        password={auth.password}
        setPassword={auth.setPassword}
        fullName={auth.fullName}
        setFullName={auth.setFullName}
        rememberMe={auth.rememberMe}
        setRememberMe={auth.setRememberMe}
        isRegistering={auth.isRegistering}
        setIsRegistering={auth.setIsRegistering}
        error={auth.error}
        isLoading={auth.isLoading}
        onSubmit={auth.signIn}
      />
    )
  }

  const activeProjects = taskState.projects.filter(project => project.status !== 'COMPLETED')
  const finishedProjects = taskState.projects.filter(project => project.status === 'COMPLETED')

  const activeProject = active.kind === 'project'
    ? taskState.projects.find(project => project.id === active.projectId) ?? null
    : null

  const activeLabel = active.kind === 'page'
    ? (active.page === 'Finished' ? 'Project Finished' : active.page)
    : activeProject?.name ?? 'Project'

  const handleFinishProject = async (projectId: string) => {
    const ok = await taskState.updateProjectStatus(projectId, 'COMPLETED')
    if (ok) setActive({ kind: 'page', page: 'Finished' })
    return ok
  }

  const handleReopenProject = async (projectId: string) => {
    const ok = await taskState.updateProjectStatus(projectId, 'ACTIVE')
    if (ok) setActive({ kind: 'project', projectId })
    return ok
  }

  const handleDeleteProject = async (projectId: string) => {
    const ok = await taskState.deleteProject(projectId)
    if (ok) setActive({ kind: 'page', page: 'Projects' })
    return ok
  }

  const handleLeaveProject = async () => {
    await taskState.reload()
    setActive({ kind: 'page', page: 'Projects' })
  }

  const page = active.kind === 'page' && active.page === 'Dashboard'
    ? (
      <DashboardPage
        tasks={taskState.tasks}
        filteredTasks={taskState.filteredTasks}
        projects={taskState.projects}
        completedCount={dashboardSummary?.completedTasks ?? taskState.completedCount}
        summary={dashboardSummary}
        schedule={scheduleState}
        search={taskState.search}
        compact={settings.compactTasks}
        onToggleTask={taskState.toggleTask}
        onDeleteTask={taskState.deleteTask}
        onEditTask={taskState.updateTask}
        onAddTask={() => openAddTask(null)}
        onViewTasks={() => setActive({ kind: 'page', page: 'Tasks' })}
        onViewSchedule={() => setActive({ kind: 'page', page: 'Schedule' })}
        userName={auth.user?.fullName ?? 'there'}
      />
    )
    : active.kind === 'page' && active.page === 'Tasks'
      ? (
        <TasksPage
          tasks={taskState.tasks}
          projects={taskState.projects}
          search={taskState.search}
          compact={settings.compactTasks}
          onToggleTask={taskState.toggleTask}
          onDeleteTask={taskState.deleteTask}
          onEditTask={taskState.updateTask}
          onAddTask={() => openAddTask(null)}
        />
      )
      : active.kind === 'page' && active.page === 'Projects' && auth.user
        ? (
          <ProjectsPage
            currentUserId={auth.user.id}
            projects={activeProjects}
            tasks={taskState.tasks}
            onOpenProject={openProjectById}
            onAddProject={() => setShowAddProject(true)}
          />
        )
      : active.kind === 'page' && active.page === 'Schedule'
        ? <SchedulePage schedule={scheduleState} />
        : active.kind === 'page' && active.page === 'Messages' && auth.user
          ? <MessagesPage currentUserId={auth.user.id} messaging={messaging} friendsState={friendsState} />
          : active.kind === 'page' && active.page === 'Notifications'
            ? (
              <NotificationsPage
                notificationState={notificationState}
                friendsState={friendsState}
                onOpenChat={openChatWith}
                onOpenProject={openProjectById}
                onProjectJoined={taskState.reload}
              />
            )
            : active.kind === 'page' && active.page === 'Finished'
              ? (
                <FinishedProjectsPage
                  projects={finishedProjects}
                  tasks={taskState.tasks}
                  onOpenProject={openProjectById}
                  onReopenProject={handleReopenProject}
                />
              )
              : active.kind === 'page' && active.page === 'Setting'
                ? <SettingPage user={auth.user} settings={settings} onUpdateProfile={auth.updateProfile} onLogout={auth.signOut} />
          : activeProject
            ? (
              <ProjectPage
                key={activeProject.id}
                project={activeProject}
                projects={activeProjects}
                currentUser={auth.user}
                tasks={taskState.tasks}
                friends={friendsState.acceptedFriends}
                search={taskState.search}
                compact={settings.compactTasks}
                onToggleTask={taskState.toggleTask}
                onDeleteTask={taskState.deleteTask}
                onEditTask={taskState.updateTask}
                onAddTask={(projectId, assigneeId) => openAddTask(projectId, assigneeId ?? null)}
                onFinishProject={handleFinishProject}
                onReopenProject={handleReopenProject}
                onDeleteProject={handleDeleteProject}
                onLeaveProject={handleLeaveProject}
              />
            )
            : (
              <TasksPage
                tasks={taskState.tasks}
                projects={taskState.projects}
                search={taskState.search}
                compact={settings.compactTasks}
                onToggleTask={taskState.toggleTask}
                onDeleteTask={taskState.deleteTask}
                onEditTask={taskState.updateTask}
                onAddTask={() => openAddTask(null)}
              />
            )

  return (
    <div className={`app-shell ${sidebar.collapsed ? 'is-collapsed' : ''}`}>
      <Sidebar
        collapsed={sidebar.collapsed}
        active={active}
        onNavigate={setActive}
        onToggle={sidebar.toggle}
        projects={activeProjects}
        user={auth.user}
        taskCount={taskState.tasks.length}
        finishedProjectCount={finishedProjects.length}
        unreadMessages={messaging.totalUnread}
        unreadNotifications={notificationState.unreadCount}
        conversations={messaging.conversations}
        peopleQuery={messaging.searchQuery}
        onPeopleQueryChange={messaging.setSearchQuery}
        peopleResults={messaging.searchResults}
        searchingPeople={messaging.searching}
        selectedPeerId={messaging.selectedPeer?.id ?? null}
        onSelectPerson={openChatWith}
        getRelationship={friendsState.getRelationship}
        onAddFriend={friendsState.sendFriendRequest}
        onAcceptFriend={acceptFriendAndRefresh}
        friendBusyId={friendsState.busyId}
        onAddProject={() => setShowAddProject(true)}
      />

      <main className="main-area">
        <TopBar
          activeLabel={activeLabel}
          search={taskState.search}
          onSearch={taskState.setSearch}
          user={auth.user}
          tasks={taskState.tasks}
          unreadNotifications={notificationState.unreadCount}
          notificationsEnabled={settings.notificationsEnabled}
          onOpenSettings={() => setActive({ kind: 'page', page: 'Setting' })}
          onOpenTasks={() => setActive({ kind: 'page', page: 'Tasks' })}
          onOpenNotifications={() => setActive({ kind: 'page', page: 'Notifications' })}
          onLogout={auth.signOut}
        />
        {taskState.error && <p className="api-error" role="alert">{taskState.error}</p>}
        {taskState.loading && <p className="api-loading">Loading workspace…</p>}
        {page}
      </main>

      {addTaskModal.open && (
        <TaskFormModal
          mode="create"
          projects={activeProjects}
          defaultProjectId={addTaskModal.defaultProjectId}
          defaultAssigneeId={addTaskModal.defaultAssigneeId}
          onClose={() => setAddTaskModal({ open: false, defaultProjectId: null, defaultAssigneeId: null })}
          onSubmit={addTask}
        />
      )}

      {showAddProject && (
        <div className="modal-backdrop" onClick={() => setShowAddProject(false)}>
          <form
            className="add-modal"
            onSubmit={event => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              void taskState.addProject(String(form.get('name') ?? ''))
              setShowAddProject(false)
            }}
            onClick={event => event.stopPropagation()}
          >
            <button type="button" className="modal-close" onClick={() => setShowAddProject(false)}>×</button>
            <h2>Create a project</h2>
            <input name="name" autoFocus placeholder="e.g. Website redesign" required />
            <button className="primary-button" type="submit">Create project <span>→</span></button>
          </form>
        </div>
      )}
    </div>
  )
}
