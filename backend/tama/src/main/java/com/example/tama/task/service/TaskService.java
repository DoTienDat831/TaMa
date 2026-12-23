package com.example.tama.task.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.Task;
import com.example.tama.entity.TaskPriority;
import com.example.tama.entity.TaskStatus;
import com.example.tama.entity.User;
import com.example.tama.entity.Workspace;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.security.SecurityUtils;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.task.dto.CreateTaskRequest;
import com.example.tama.task.dto.TaskResponse;
import com.example.tama.task.dto.UpdateTaskRequest;
import com.example.tama.task.repository.TaskRepository;
import com.example.tama.user.repository.UserRepository;
import com.example.tama.workspace.repository.WorkspaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TaskService {
    private final TaskRepository tasks;
    private final WorkspaceRepository workspaces;
    private final ProjectRepository projects;
    private final ProjectMemberRepository projectMembers;
    private final UserRepository users;
    private final WorkspaceAccessGuard accessGuard;
    private final NotificationService notificationService;

    public TaskService(TaskRepository tasks, WorkspaceRepository workspaces,
                       ProjectRepository projects, ProjectMemberRepository projectMembers,
                       UserRepository users, WorkspaceAccessGuard accessGuard,
                       NotificationService notificationService) {
        this.tasks = tasks;
        this.workspaces = workspaces;
        this.projects = projects;
        this.projectMembers = projectMembers;
        this.users = users;
        this.accessGuard = accessGuard;
        this.notificationService = notificationService;
    }

    @Transactional
    public TaskResponse create(CreateTaskRequest request) {
        requireText(request.title());
        if (request.dueAt() == null) {
            throw new BadRequestException("Task deadline is required");
        }
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = null;
        Workspace workspace;
        if (request.projectId() != null) {
            project = projects.findById(request.projectId())
                    .filter(p -> p.getArchivedAt() == null)
                    .orElseThrow(() -> new ResourceNotFoundException("Project", request.projectId()));
            requireProjectOrWorkspaceAccess(project, currentUserId);
            workspace = project.getWorkspace();
        } else {
            accessGuard.requireMember(request.workspaceId(), currentUserId);
            workspace = workspaces.findById(request.workspaceId())
                    .orElseThrow(() -> new ResourceNotFoundException("Workspace", request.workspaceId()));
        }

        User creator = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        Task task = new Task();
        task.setWorkspace(workspace);
        task.setProject(project);
        task.setCreatedBy(creator);
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setDueAt(request.dueAt());
        task.setPriority(request.priority() == null ? TaskPriority.MEDIUM : request.priority());
        task.setColor(request.color());
        task.setStatus(TaskStatus.TODO);

        User assignee = null;
        if (request.assigneeId() != null) {
            requireAssigneeEligible(workspace.getId(), project, request.assigneeId());
            assignee = getUser(request.assigneeId());
            task.setAssignee(assignee);
        }

        Task saved = tasks.save(task);
        if (assignee != null && !assignee.getId().equals(currentUserId)) {
            notifyTaskAssigned(assignee, creator, saved);
        }
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> findByWorkspace(UUID workspaceId, UUID projectId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        if (projectId != null) {
            Project project = projects.findById(projectId)
                    .filter(p -> p.getArchivedAt() == null)
                    .orElseThrow(() -> new ResourceNotFoundException("Project", projectId));
            requireProjectOrWorkspaceAccess(project, currentUserId);
            return tasks.findByProjectIdAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(projectId)
                    .stream().map(TaskService::toResponse).toList();
        }

        accessGuard.requireMember(workspaceId, currentUserId);
        Map<UUID, Task> combined = new LinkedHashMap<>();
        for (Task t : tasks.findByWorkspaceIdAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(workspaceId)) {
            combined.put(t.getId(), t);
        }
        List<UUID> memberProjectIds = projectMembers.findActiveProjectIdsForUser(currentUserId);
        if (!memberProjectIds.isEmpty()) {
            for (Task t : tasks.findByProjectIdInAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(memberProjectIds)) {
                combined.putIfAbsent(t.getId(), t);
            }
        }
        return combined.values().stream().map(TaskService::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public TaskResponse findById(UUID id) {
        Task task = getTask(id);
        requireTaskAccess(task, SecurityUtils.currentUserId());
        return toResponse(task);
    }

    @Transactional
    public TaskResponse update(UUID id, UpdateTaskRequest request) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Task task = getTask(id);
        requireTaskAccess(task, currentUserId);
        if (request.title() != null) {
            requireText(request.title());
            task.setTitle(request.title().trim());
        }
        if (request.description() != null) task.setDescription(request.description());
        if (request.dueAt() != null) task.setDueAt(request.dueAt());
        if (request.status() != null) task.setStatus(request.status());
        if (request.priority() != null) task.setPriority(request.priority());
        if (request.color() != null) task.setColor(request.color());
        if (Boolean.TRUE.equals(request.clearProject())) {
            task.setProject(null);
        } else if (request.projectId() != null) {
            Project targetProject = projects.findById(request.projectId())
                    .filter(p -> p.getArchivedAt() == null)
                    .orElseThrow(() -> new ResourceNotFoundException("Project", request.projectId()));
            requireProjectOrWorkspaceAccess(targetProject, currentUserId);
            task.setProject(targetProject);
            task.setWorkspace(targetProject.getWorkspace());
        }

        UUID previousAssigneeId = task.getAssignee() == null ? null : task.getAssignee().getId();
        User newAssignee = null;
        if (Boolean.TRUE.equals(request.clearAssignee())) {
            task.setAssignee(null);
        } else if (request.assigneeId() != null) {
            requireAssigneeEligible(task.getWorkspace().getId(), task.getProject(), request.assigneeId());
            newAssignee = getUser(request.assigneeId());
            task.setAssignee(newAssignee);
        }

        Task saved = tasks.save(task);
        if (newAssignee != null
                && !newAssignee.getId().equals(previousAssigneeId)
                && !newAssignee.getId().equals(currentUserId)) {
            User actor = getUser(currentUserId);
            notifyTaskAssigned(newAssignee, actor, saved);
        }
        return toResponse(saved);
    }

    @Transactional
    public TaskResponse setStatus(UUID id, TaskStatus status) {
        Task task = getTask(id);
        requireTaskAccess(task, SecurityUtils.currentUserId());
        task.setStatus(status);
        return toResponse(tasks.save(task));
    }

    @Transactional
    public void delete(UUID id) {
        Task task = getTask(id);
        requireTaskAccess(task, SecurityUtils.currentUserId());
        task.setArchivedAt(Instant.now());
        tasks.save(task);
    }

    private void notifyTaskAssigned(User assignee, User actor, Task task) {
        String projectSuffix = task.getProject() != null ? " in \"" + task.getProject().getName() + "\"" : "";
        notificationService.notify(
                assignee,
                actor,
                NotificationType.TASK_ASSIGNED,
                "Task assigned: " + task.getTitle(),
                actor.getFullName() + " assigned you \"" + task.getTitle() + "\"" + projectSuffix + ".",
                task.getProject() != null ? task.getProject().getId() : task.getId()
        );
    }

    private void requireProjectOrWorkspaceAccess(Project project, UUID userId) {
        if (projectMembers.existsByProjectIdAndUserIdAndStatus(project.getId(), userId, ProjectMemberStatus.ACCEPTED)) {
            return;
        }
        try {
            accessGuard.requireMember(project.getWorkspace().getId(), userId);
        } catch (ForbiddenException ex) {
            throw new ForbiddenException("You do not have access to this project");
        }
    }

    private void requireTaskAccess(Task task, UUID userId) {
        if (task.getProject() != null
                && projectMembers.existsByProjectIdAndUserIdAndStatus(task.getProject().getId(), userId, ProjectMemberStatus.ACCEPTED)) {
            return;
        }
        accessGuard.requireMember(task.getWorkspace().getId(), userId);
    }

    private void requireAssigneeEligible(UUID workspaceId, Project project, UUID assigneeId) {
        if (project != null) {
            if (project.getCreatedBy().getId().equals(assigneeId)
                    || projectMembers.existsByProjectIdAndUserIdAndStatus(project.getId(), assigneeId, ProjectMemberStatus.ACCEPTED)) {
                return;
            }
        }
        accessGuard.requireMember(workspaceId, assigneeId);
    }

    private Task getTask(UUID id) {
        return tasks.findById(id).filter(task -> task.getArchivedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Task", id));
    }

    private User getUser(UUID id) {
        return users.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
    }

    private static void requireText(String title) {
        if (title == null || title.isBlank()) throw new BadRequestException("Task title is required");
    }

    private static TaskResponse toResponse(Task task) {
        return new TaskResponse(
                task.getId(),
                task.getWorkspace().getId(),
                task.getProject() == null ? null : task.getProject().getId(),
                task.getProject() == null ? null : task.getProject().getName(),
                task.getTitle(),
                task.getDescription(),
                task.getDueAt(),
                task.getStatus(),
                task.getPriority(),
                task.getColor(),
                task.getCreatedBy().getId(),
                task.getAssignee() == null ? null : task.getAssignee().getId(),
                task.getAssignee() == null ? null : task.getAssignee().getFullName(),
                task.getCompletedAt(),
                task.getCreatedAt(),
                task.getUpdatedAt()
        );
    }
}
