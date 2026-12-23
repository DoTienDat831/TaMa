package com.example.tama.projectchat.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMember;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.ProjectMessage;
import com.example.tama.entity.User;
import com.example.tama.entity.Workspace;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.projectchat.dto.ProjectMessageResponse;
import com.example.tama.projectchat.dto.SendProjectMessageRequest;
import com.example.tama.projectchat.repository.ProjectMessageRepository;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.repository.UserRepository;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectChatServiceTest {
    @Mock private ProjectMessageRepository messages;
    @Mock private ProjectRepository projects;
    @Mock private ProjectMemberRepository projectMembers;
    @Mock private UserRepository users;
    @Mock private WorkspaceAccessGuard accessGuard;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private ProjectChatService service;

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
    void sendRequiresAtLeastTwoAcceptedMembers() {
        UUID projectId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(UUID.randomUUID());
        User owner = new User();
        owner.setId(currentUserId);

        Project project = new Project();
        project.setId(projectId);
        project.setWorkspace(workspace);
        project.setCreatedBy(owner);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(projectMembers.findByProjectIdAndStatusInOrderByJoinedAtAsc(projectId, List.of(ProjectMemberStatus.ACCEPTED)))
                .thenReturn(List.of());

        assertThatThrownBy(() -> service.send(projectId, new SendProjectMessageRequest("Hello")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("at least 2 accepted members");
    }

    @Test
    void sendPersistsGroupMessageAndNotifiesOtherMembers() {
        UUID projectId = UUID.randomUUID();
        UUID teammateId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(UUID.randomUUID());

        User owner = new User();
        owner.setId(currentUserId);
        owner.setFullName("Alice");
        owner.setEmail("alice@example.com");

        User teammate = new User();
        teammate.setId(teammateId);
        teammate.setFullName("Bob");
        teammate.setEmail("bob@example.com");

        Project project = new Project();
        project.setId(projectId);
        project.setName("Design");
        project.setWorkspace(workspace);
        project.setCreatedBy(owner);

        ProjectMember pm = new ProjectMember();
        pm.setProject(project);
        pm.setUser(teammate);
        pm.setStatus(ProjectMemberStatus.ACCEPTED);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(projectMembers.findByProjectIdAndStatusInOrderByJoinedAtAsc(projectId, List.of(ProjectMemberStatus.ACCEPTED)))
                .thenReturn(List.of(pm));
        when(users.findById(currentUserId)).thenReturn(Optional.of(owner));
        when(messages.save(any(ProjectMessage.class))).thenAnswer(inv -> {
            ProjectMessage saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            saved.setCreatedAt(Instant.now());
            return saved;
        });

        ProjectMessageResponse response = service.send(projectId, new SendProjectMessageRequest("Team sync at 3pm"));

        assertThat(response.content()).isEqualTo("Team sync at 3pm");
        assertThat(response.sender().id()).isEqualTo(currentUserId);
        verify(notificationService).notify(
                eq(teammate),
                eq(owner),
                eq(NotificationType.PROJECT_MESSAGE),
                eq("Design · Alice"),
                eq("Team sync at 3pm"),
                eq(projectId)
        );
    }
}
