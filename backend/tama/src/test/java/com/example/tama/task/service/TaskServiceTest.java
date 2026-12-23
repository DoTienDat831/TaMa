package com.example.tama.task.service;

import com.example.tama.common.exception.ForbiddenException;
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
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.task.dto.CreateTaskRequest;
import com.example.tama.task.dto.TaskResponse;
import com.example.tama.task.dto.UpdateTaskRequest;
import com.example.tama.task.repository.TaskRepository;
import com.example.tama.user.repository.UserRepository;
import com.example.tama.workspace.repository.WorkspaceRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskServiceTest {
    @Mock private TaskRepository tasks;
    @Mock private WorkspaceRepository workspaces;
    @Mock private ProjectRepository projects;
    @Mock private ProjectMemberRepository projectMembers;
    @Mock private UserRepository users;
    @Mock private WorkspaceAccessGuard accessGuard;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private TaskService service;

    private UUID currentUserId;

    @BeforeEach
    void setUpAuth() {
        currentUserId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(currentUserId, null, List.of())
        );
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createUsesAuthenticatedUserAssignsMemberAndNotifies() {
        UUID workspaceId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID assigneeId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        User creator = new User();
        creator.setId(currentUserId);
        creator.setFullName("Alice");
        User assignee = new User();
        assignee.setId(assigneeId);
        assignee.setFullName("Bob");

        Project project = new Project();
        project.setId(projectId);
        project.setName("Backend");
        project.setWorkspace(workspace);
        project.setCreatedBy(creator);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, assigneeId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(users.findById(currentUserId)).thenReturn(Optional.of(creator));
        when(users.findById(assigneeId)).thenReturn(Optional.of(assignee));
        when(tasks.save(any(Task.class))).thenAnswer(inv -> {
            Task saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        CreateTaskRequest request = new CreateTaskRequest(
                workspaceId, projectId, UUID.randomUUID(), assigneeId,
                "Ship P2", "Add tests", Instant.now().plusSeconds(3600),
                TaskPriority.HIGH, "blue"
        );

        TaskResponse response = service.create(request);

        assertThat(response.createdByUserId()).isEqualTo(currentUserId);
        assertThat(response.projectId()).isEqualTo(projectId);
        assertThat(response.projectName()).isEqualTo("Backend");
        assertThat(response.assigneeId()).isEqualTo(assigneeId);
        assertThat(response.assigneeName()).isEqualTo("Bob");
        assertThat(response.priority()).isEqualTo(TaskPriority.HIGH);
        verify(notificationService).notify(
                eq(assignee),
                eq(creator),
                eq(NotificationType.TASK_ASSIGNED),
                eq("Task assigned: Ship P2"),
                contains("Alice"),
                eq(projectId)
        );
    }

    @Test
    void updateCanClearProjectAndAssignee() {
        UUID workspaceId = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        User creator = new User();
        creator.setId(currentUserId);
        Project project = new Project();
        project.setId(UUID.randomUUID());
        project.setName("Old Project");
        project.setWorkspace(workspace);
        project.setCreatedBy(creator);

        Task existing = new Task();
        existing.setId(taskId);
        existing.setWorkspace(workspace);
        existing.setCreatedBy(creator);
        existing.setProject(project);
        existing.setAssignee(creator);
        existing.setTitle("Old title");
        existing.setStatus(TaskStatus.TODO);
        existing.setPriority(TaskPriority.MEDIUM);

        when(tasks.findById(taskId)).thenReturn(Optional.of(existing));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(project.getId(), currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(tasks.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateTaskRequest request = new UpdateTaskRequest(
                "Updated title", "New notes", Instant.now().plusSeconds(7200),
                null, TaskPriority.URGENT, null, true, null, true, null
        );

        TaskResponse response = service.update(taskId, request);

        assertThat(response.projectId()).isNull();
        assertThat(response.assigneeId()).isNull();
        assertThat(response.priority()).isEqualTo(TaskPriority.URGENT);
        assertThat(response.title()).isEqualTo("Updated title");
    }

    @Test
    void deleteRejectsUnauthorizedWorkspaceMember() {
        UUID workspaceId = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        Task existing = new Task();
        existing.setId(taskId);
        existing.setWorkspace(workspace);

        when(tasks.findById(taskId)).thenReturn(Optional.of(existing));
        doThrow(new ForbiddenException("No access")).when(accessGuard).requireMember(workspaceId, currentUserId);

        assertThatThrownBy(() -> service.delete(taskId))
                .isInstanceOf(ForbiddenException.class);
    }
}
