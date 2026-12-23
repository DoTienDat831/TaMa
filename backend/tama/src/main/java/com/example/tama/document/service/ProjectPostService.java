package com.example.tama.document.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.document.dto.ProjectPostResponse;
import com.example.tama.document.repository.ProjectPostRepository;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.ProjectPost;
import com.example.tama.entity.User;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.security.SecurityUtils;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ProjectPostService {
    private static final long MAX_FILE_BYTES = 12L * 1024 * 1024; // 12 MB
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "png", "jpg", "jpeg", "gif", "webp",
            "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
            "txt", "csv", "md", "zip"
    );

    private final ProjectPostRepository posts;
    private final ProjectRepository projects;
    private final ProjectMemberRepository projectMembers;
    private final UserRepository users;
    private final WorkspaceAccessGuard accessGuard;

    public ProjectPostService(
            ProjectPostRepository posts,
            ProjectRepository projects,
            ProjectMemberRepository projectMembers,
            UserRepository users,
            WorkspaceAccessGuard accessGuard
    ) {
        this.posts = posts;
        this.projects = projects;
        this.projectMembers = projectMembers;
        this.users = users;
        this.accessGuard = accessGuard;
    }

    @Transactional(readOnly = true)
    public List<ProjectPostResponse> listPosts(UUID projectId) {
        Project project = getProject(projectId);
        requireProjectAccess(project, SecurityUtils.currentUserId());
        return posts.findByProjectIdOrderByCreatedAtDesc(projectId).stream()
                .map(ProjectPostService::toResponse)
                .toList();
    }

    @Transactional
    public ProjectPostResponse createPost(UUID projectId, String content, MultipartFile file) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectAccess(project, currentUserId);

        String trimmedContent = content == null ? "" : content.trim();
        boolean hasFile = file != null && !file.isEmpty();
        if (trimmedContent.isEmpty() && !hasFile) {
            throw new BadRequestException("Write a message or attach a photo/document");
        }

        User author = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        ProjectPost post = new ProjectPost();
        post.setProject(project);
        post.setAuthor(author);
        post.setContent(trimmedContent.isEmpty() ? null : trimmedContent);

        if (hasFile) {
            if (file.getSize() > MAX_FILE_BYTES) {
                throw new BadRequestException("File size must be at most 12 MB");
            }
            String originalName = sanitizeFilename(file.getOriginalFilename());
            String ext = getExtension(originalName);
            if (!ALLOWED_EXTENSIONS.contains(ext)) {
                throw new BadRequestException("Unsupported file type. Allowed: images, PDF, Word, Excel, PowerPoint, TXT, CSV, MD, ZIP");
            }
            String contentType = file.getContentType();
            if (contentType == null || contentType.isBlank()) {
                contentType = "application/octet-stream";
            }
            try {
                post.setFileName(originalName);
                post.setFileType(contentType);
                post.setFileSize(file.getSize());
                post.setFileData(file.getBytes());
            } catch (IOException ex) {
                throw new BadRequestException("Failed to read uploaded file");
            }
        }

        return toResponse(posts.save(post));
    }

    @Transactional(readOnly = true)
    public DownloadedFile getFile(UUID projectId, UUID postId) {
        Project project = getProject(projectId);
        requireProjectAccess(project, SecurityUtils.currentUserId());
        ProjectPost post = posts.findByIdAndProjectId(postId, projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project post", postId));
        if (post.getFileData() == null || post.getFileName() == null) {
            throw new ResourceNotFoundException("Attachment", postId);
        }
        return new DownloadedFile(post.getFileName(), post.getFileType(), post.getFileData());
    }

    @Transactional
    public void deletePost(UUID projectId, UUID postId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectAccess(project, currentUserId);
        ProjectPost post = posts.findByIdAndProjectId(postId, projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project post", postId));
        boolean isAuthor = post.getAuthor().getId().equals(currentUserId);
        boolean isProjectOwner = project.getCreatedBy().getId().equals(currentUserId);
        if (!isAuthor && !isProjectOwner) {
            throw new ForbiddenException("Only the post author or project owner can delete this post");
        }
        posts.delete(post);
    }

    private Project getProject(UUID projectId) {
        return projects.findById(projectId)
                .filter(p -> p.getArchivedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Project", projectId));
    }

    private void requireProjectAccess(Project project, UUID userId) {
        if (projectMembers.existsByProjectIdAndUserIdAndStatus(project.getId(), userId, ProjectMemberStatus.ACCEPTED)) {
            return;
        }
        try {
            accessGuard.requireMember(project.getWorkspace().getId(), userId);
        } catch (ForbiddenException ex) {
            throw new ForbiddenException("You do not have access to this project");
        }
    }

    private static String sanitizeFilename(String raw) {
        if (raw == null || raw.isBlank()) return "attachment";
        String cleaned = raw.replace("\\", "/");
        int slash = cleaned.lastIndexOf('/');
        String base = slash >= 0 ? cleaned.substring(slash + 1) : cleaned;
        return base.length() > 240 ? base.substring(0, 240) : base;
    }

    private static String getExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static ProjectPostResponse toResponse(ProjectPost post) {
        User author = post.getAuthor();
        UserSummaryResponse authorSummary = new UserSummaryResponse(
                author.getId(), author.getEmail(), author.getFullName(), author.getAvatarUrl()
        );
        boolean hasFile = post.getFileName() != null;
        boolean isImage = hasFile && post.getFileType() != null
                && post.getFileType().toLowerCase(Locale.ROOT).startsWith("image/");
        return new ProjectPostResponse(
                post.getId(),
                post.getProject().getId(),
                authorSummary,
                post.getContent(),
                hasFile,
                post.getFileName(),
                post.getFileType(),
                post.getFileSize(),
                isImage,
                post.getCreatedAt()
        );
    }

    public record DownloadedFile(String fileName, String contentType, byte[] data) { }
}
