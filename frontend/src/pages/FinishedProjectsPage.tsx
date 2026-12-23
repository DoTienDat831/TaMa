import { useState } from 'react'
import { CheckCircle2, FolderOpen, RotateCcw } from 'lucide-react'
import type { ApiProject } from '../api/client'
import type { Task } from '../hooks/useTasks'
import ConfirmDialog from '../components/ConfirmDialog'
import '../styles/project.css'

type Props = {
  projects: ApiProject[]
  tasks: Task[]
  onOpenProject: (projectId: string) => void
  onReopenProject: (projectId: string) => boolean | Promise<boolean>
}

export default function FinishedProjectsPage({
  projects,
  tasks,
  onOpenProject,
  onReopenProject,
}: Props) {
  const [reopeningProject, setReopeningProject] = useState<ApiProject | null>(null)

  return (
    <section className="page-content tasks-page finished-projects-page">
      <div className="page-header">
        <div>
          <h1>Finished Projects</h1>
        </div>
      </div>

      {projects.length === 0 ? (
        <section className="panel finished-empty-panel">
          <div className="empty-tasks">
            No finished projects yet. Open any active project and click “Finish project” when it's done.
          </div>
        </section>
      ) : (
        <div className="finished-projects-grid">
          {projects.map(project => {
            const projectTasks = tasks.filter(t => t.projectId === project.id)
            const completedTasks = projectTasks.filter(t => t.done).length
            const pct = projectTasks.length === 0
              ? 100
              : Math.round((completedTasks / projectTasks.length) * 100)

            return (
              <article key={project.id} className="panel finished-project-card">
                <div className="finished-card-top">
                  <div className="finished-card-title">
                    <i className={`project-dot ${project.color || 'blue'}`} />
                    <h2>{project.name}</h2>
                  </div>
                  <span className="finished-status-pill">
                    <CheckCircle2 size={12} />
                    <span>Finished</span>
                  </span>
                </div>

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

                <div className="finished-card-actions">
                  <button
                    type="button"
                    className="notif-btn notif-btn-secondary"
                    onClick={() => onOpenProject(project.id)}
                  >
                    <FolderOpen size={13} />
                    <span>View project</span>
                  </button>
                  <button
                    type="button"
                    className="notif-btn notif-btn-ghost"
                    onClick={() => setReopeningProject(project)}
                  >
                    <RotateCcw size={13} />
                    <span>Reopen</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(reopeningProject)}
        title="Reopen project?"
        message={reopeningProject ? `Move “${reopeningProject.name}” back to your active projects list?` : ''}
        confirmLabel="Reopen project"
        tone="primary"
        onCancel={() => setReopeningProject(null)}
        onConfirm={async () => {
          if (reopeningProject) {
            await onReopenProject(reopeningProject.id)
          }
          setReopeningProject(null)
        }}
      />
    </section>
  )
}
