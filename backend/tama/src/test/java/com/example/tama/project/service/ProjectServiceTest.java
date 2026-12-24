package com.example.tama.project.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMember;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.ProjectStatus;
import com.example.tama.entity.User;
import com.example.tama.entity.Workspace;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.project.dto.CreateProjectRequest;
import com.example.tama.project.dto.ProjectMemberResponse;
import com.example.tama.project.dto.ProjectResponse;
import com.example.tama.project.dto.UpdateProjectRequest;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.security.WorkspaceAccessGuard;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectServiceTest {
    @Mock private ProjectRepository projects;
    @Mock private ProjectMemberRepository projectMembers;
    @Mock private WorkspaceRepository workspaces;
    @Mock private UserRepository users;
    @Mock private WorkspaceAccessGuard accessGuard;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private ProjectService service;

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
    void createRestoresArchivedProjectWithSameName() {
        UUID workspaceId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        User user = new User();
        user.setId(currentUserId);

        Project archived = new Project();
        archived.setId(UUID.randomUUID());
        archived.setWorkspace(workspace);
        archived.setName("Roadmap");
        archived.setStatus(ProjectStatus.ARCHIVED);
        archived.setArchivedAt(Instant.now());

        when(workspaces.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(users.findById(currentUserId)).thenReturn(Optional.of(user));
        when(projects.findByWorkspaceIdAndNameIgnoreCase(workspaceId, "Roadmap")).thenReturn(Optional.of(archived));
        when(projects.save(any(Project.class))).thenAnswer(inv -> inv.getArgument(0));

        ProjectResponse response = service.create(new CreateProjectRequest(workspaceId, null, "Roadmap", "Q3", "blue"));

        assertThat(response.id()).isEqualTo(archived.getId());
        assertThat(response.status()).isEqualTo(ProjectStatus.ACTIVE);
        assertThat(archived.getArchivedAt()).isNull();
    }

    @Test
    void createRejectsDuplicateActiveProjectName() {
        UUID workspaceId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        User user = new User();
        user.setId(currentUserId);

        Project active = new Project();
        active.setId(UUID.randomUUID());
        active.setWorkspace(workspace);
        active.setName("Roadmap");
        active.setStatus(ProjectStatus.ACTIVE);

        when(workspaces.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(users.findById(currentUserId)).thenReturn(Optional.of(user));
        when(projects.findByWorkspaceIdAndNameIgnoreCase(workspaceId, "Roadmap")).thenReturn(Optional.of(active));

        assertThatThrownBy(() -> service.create(new CreateProjectRequest(workspaceId, null, "Roadmap", null, "blue")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("already exists");
    }

    @Test
    void addMemberCreatesPendingInviteAndNotifiesTarget() {
        UUID workspaceId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID targetUserId = UUID.randomUUID();
        UUID inviteId = UUID.randomUUID();

        Workspace workspace = new Workspace();
        workspace.setId(workspaceId);
        User owner = new User();
        owner.setId(currentUserId);
        owner.setFullName("Alice");
        owner.setEmail("alice@example.com");

        User target = new User();
        target.setId(targetUserId);
        target.setFullName("Bob");
        target.setEmail("bob@example.com");

        Project project = new Project();
        project.setId(projectId);
        project.setName("Design");
        project.setWorkspace(workspace);
        project.setCreatedBy(owner);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserId(projectId, currentUserId)).thenReturn(true);
        when(projectMembers.findByProjectIdAndUserId(projectId, targetUserId)).thenReturn(Optional.empty());
        when(users.findById(targetUserId)).thenReturn(Optional.of(target));
        when(users.findById(currentUserId)).thenReturn(Optional.of(owner));
        when(projectMembers.save(any(ProjectMember.class))).thenAnswer(inv -> {
            ProjectMember m = inv.getArgument(0);
            m.setId(inviteId);
            m.setJoinedAt(Instant.now());
            return m;
        });

        ProjectMemberResponse response = service.addMember(projectId, targetUserId);

        assertThat(response.userId()).isEqualTo(targetUserId);
        assertThat(response.status()).isEqualTo(ProjectMemberStatus.PENDING);
        verify(notificationService).notify(
                eq(target),
                eq(owner),
                eq(NotificationType.PROJECT_INVITE),
                eq("Invitation to join Design"),
                contains("Alice"),
                eq(inviteId)
        );
    }

    @Test
    void acceptInviteMarksAcceptedAndNotifiesOwner() {
        UUID projectId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID inviteId = UUID.randomUUID();

        User owner = new User();
        owner.setId(ownerId);
        owner.setFullName("Alice");
        owner.setEmail("alice@example.com");

        User invitee = new User();
        invitee.setId(currentUserId);
        invitee.setFullName("Bob");
        invitee.setEmail("bob@example.com");

        Project project = new Project();
        project.setId(projectId);
        project.setName("Design");
        project.setCreatedBy(owner);

        ProjectMember pending = new ProjectMember();
        pending.setId(inviteId);
        pending.setProject(project);
        pending.setUser(invitee);
        pending.setRole("MEMBER");
        pending.setStatus(ProjectMemberStatus.PENDING);

        when(projectMembers.findById(inviteId)).thenReturn(Optional.of(pending));
        when(projectMembers.save(any(ProjectMember.class))).thenAnswer(inv -> inv.getArgument(0));

        ProjectMemberResponse response = service.acceptInvite(inviteId);

        assertThat(response.status()).isEqualTo(ProjectMemberStatus.ACCEPTED);
        verify(notificationService).markByReferenceRead(currentUserId, inviteId);
        verify(notificationService).notify(
                eq(owner),
                eq(invitee),
                eq(NotificationType.PROJECT_ACCEPTED),
                eq("Project invitation accepted"),
                contains("Bob"),
                eq(projectId)
        );
    }

    @Test
    void staffCannotFinishOrDeleteProject() {
        UUID projectId = UUID.randomUUID();
        User creator = new User();
        creator.setId(UUID.randomUUID());
        User staffUser = new User();
        staffUser.setId(currentUserId);

        Project project = new Project();
        project.setId(projectId);
        project.setName("Design");
        project.setCreatedBy(creator);

        ProjectMember staff = new ProjectMember();
        staff.setProject(project);
        staff.setUser(staffUser);
        staff.setRole("STAFF");
        staff.setStatus(ProjectMemberStatus.ACCEPTED);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(projectMembers.findByProjectIdAndUserId(projectId, currentUserId)).thenReturn(Optional.of(staff));

        assertThatThrownBy(() -> service.update(projectId, new UpdateProjectRequest(null, null, null, ProjectStatus.COMPLETED)))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.delete(projectId))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void staffCanLeaveProject() {
        UUID projectId = UUID.randomUUID();
        User creator = new User();
        creator.setId(UUID.randomUUID());
        User staffUser = new User();
        staffUser.setId(currentUserId);

        Project project = new Project();
        project.setId(projectId);
        project.setCreatedBy(creator);

        ProjectMember staff = new ProjectMember();
        staff.setProject(project);
        staff.setUser(staffUser);
        staff.setRole("STAFF");
        staff.setStatus(ProjectMemberStatus.ACCEPTED);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.findByProjectIdAndUserId(projectId, currentUserId)).thenReturn(Optional.of(staff));

        service.leaveProject(projectId);

        verify(projectMembers).delete(staff);
    }
}
