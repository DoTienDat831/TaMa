package com.example.tama.document.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.document.dto.ProjectPostResponse;
import com.example.tama.document.repository.ProjectPostRepository;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.ProjectPost;
import com.example.tama.entity.User;
import com.example.tama.entity.Workspace;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectPostServiceTest {
    @Mock private ProjectPostRepository posts;
    @Mock private ProjectRepository projects;
    @Mock private ProjectMemberRepository projectMembers;
    @Mock private UserRepository users;
    @Mock private WorkspaceAccessGuard accessGuard;

    @InjectMocks
    private ProjectPostService service;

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
    void createPostAcceptsPdfDocumentAttachment() {
        UUID projectId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(UUID.randomUUID());
        User author = new User();
        author.setId(currentUserId);
        author.setFullName("Alice");
        author.setEmail("alice@example.com");

        Project project = new Project();
        project.setId(projectId);
        project.setName("Design");
        project.setWorkspace(workspace);
        project.setCreatedBy(author);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(users.findById(currentUserId)).thenReturn(Optional.of(author));
        when(posts.save(any(ProjectPost.class))).thenAnswer(inv -> {
            ProjectPost saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            saved.setCreatedAt(Instant.now());
            return saved;
        });

        MockMultipartFile pdf = new MockMultipartFile("file", "report.pdf", "application/pdf", "PDFDATA".getBytes());
        ProjectPostResponse response = service.createPost(projectId, "Weekly report", pdf);

        assertThat(response.hasFile()).isTrue();
        assertThat(response.isImage()).isFalse();
        assertThat(response.fileName()).isEqualTo("report.pdf");
        assertThat(response.content()).isEqualTo("Weekly report");
    }

    @Test
    void createPostRejectsUnsupportedFileExtension() {
        UUID projectId = UUID.randomUUID();
        Workspace workspace = new Workspace();
        workspace.setId(UUID.randomUUID());
        User author = new User();
        author.setId(currentUserId);

        Project project = new Project();
        project.setId(projectId);
        project.setWorkspace(workspace);
        project.setCreatedBy(author);

        when(projects.findById(projectId)).thenReturn(Optional.of(project));
        when(projectMembers.existsByProjectIdAndUserIdAndStatus(projectId, currentUserId, ProjectMemberStatus.ACCEPTED)).thenReturn(true);
        when(users.findById(currentUserId)).thenReturn(Optional.of(author));

        MockMultipartFile exe = new MockMultipartFile("file", "malware.exe", "application/octet-stream", "BAD".getBytes());

        assertThatThrownBy(() -> service.createPost(projectId, "test", exe))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Unsupported file type");
    }
}
