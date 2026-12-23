import { useMemo, useState } from 'react'
import { FolderOpen, Users } from 'lucide-react'
import type { ApiProject } from '../api/client'
import type { Task } from '../hooks/useTasks'
import '../styles/project.css'

type FilterTab = 'ALL' | 'CREATED' | 'JOINED'

type Props = {
  currentUserId: string
  projects: ApiProject[]
  tasks: Task[]
  onOpenProject: (projectId: string) => void
  onAddProject: () => void
}

export default function ProjectsPage({
  currentUserId,
  projects,
  tasks,
  onOpenProject,
  onAddProject,
}: Props) {
  const [tab, setTab] = useState<FilterTab>('ALL')

  const createdProjects = useMemo(
    () => projects.filter(p => !p.createdByUserId || p.createdByUserId === currentUserId),
    [projects, currentUserId],
  )
  const joinedProjects = useMemo(
    () => projects.filter(p => Boolean(p.createdByUserId && p.createdByUserId !== currentUserId)),
    [projects, currentUserId],
  )

  const renderGrid = (items: ApiProject[], emptyText: string) => {
    if (items.length === 0) {
      return <p className="projects-empty-note">{emptyText}</p>
    }
    return (
      <div className="finished-projects-grid">
        {items.map(project => {
          const isOwner = !project.createdByUserId || project.createdByUserId === currentUserId
          const projectTasks = tasks.filter(t => t.projectId === project.id)
          const completedTasks = projectTasks.filter(t => t.done).length
          const pct = projectTasks.length === 0
            ? 0
            : Math.round((completedTasks / projectTasks.length) * 100)

          return (
            <article
              key={project.id}
              className="panel finished-project-card project-overview-card"
              onClick={() => onOpenProject(project.id)}
            >
              <div className="finished-card-top">
                <div className="finished-card-title">
                  <i className={`project-dot ${project.color || 'blue'}`} />
                  <h2>{project.name}</h2>
                </div>
                <span className={`project-ownership-pill ${isOwner ? 'is-owner' : 'is-joined'}`}>
                  {isOwner ? 'Created by me' : 'Joined'}
                </span>
              </div>

              {!isOwner && project.createdByName && (
                <div className="project-owner-meta">
                  <Users size={12} aria-hidden="true" />
                  <span>Owner: {project.createdByName}</span>
                </div>
              )}

              {project.description && (
                <p className="finished-card-desc">{project.description}</p>
              )}

              <div className="finished-progress-wrap">
                <div className="finished-progress-meta">
                  <span>{completedTasks} / {projectTasks.length} tasks completed</span>
                  <strong>{pct}%</strong>
                </div>
                <div className="finished-progress-bar">
                  <span style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="finished-card-actions" onClick={event => event.stopPropagation()}>
                <button
                  type="button"
                  className="notif-btn notif-btn-secondary"
                  onClick={() => onOpenProject(project.id)}
                >
                  <FolderOpen size={13} />
                  <span>Open project</span>
                </button>
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  return (
    <section className="page-content tasks-page projects-overview-page">
      <div className="page-header">
        <div>
          <h1>Projects</h1>
        </div>

        <button type="button" className="primary-button" onClick={onAddProject}>
          ＋ Add project
        </button>
      </div>

      <div className="task-tabs page-task-tabs projects-filter-tabs">
        <button className={tab === 'ALL' ? 'selected' : ''} onClick={() => setTab('ALL')}>
          All <span>{projects.length}</span>
        </button>
        <button className={tab === 'CREATED' ? 'selected' : ''} onClick={() => setTab('CREATED')}>
          Created by me <span>{createdProjects.length}</span>
        </button>
        <button className={tab === 'JOINED' ? 'selected' : ''} onClick={() => setTab('JOINED')}>
          Joined <span>{joinedProjects.length}</span>
        </button>
      </div>

      {tab === 'ALL' ? (
        <div className="projects-sections">
          <div className="projects-section-block">
            <h2 className="projects-section-title">Created by me ({createdProjects.length})</h2>
            {renderGrid(createdProjects, 'You have not created any active projects yet.')}
          </div>

          <div className="projects-section-block">
            <h2 className="projects-section-title">Joined projects ({joinedProjects.length})</h2>
            {renderGrid(joinedProjects, 'You have not joined any shared projects yet.')}
          </div>
        </div>
      ) : tab === 'CREATED' ? (
        renderGrid(createdProjects, 'You have not created any active projects yet.')
      ) : (
        renderGrid(joinedProjects, 'You have not joined any shared projects yet.')
      )}
    </section>
  )
}
