package com.example.tama.project.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.common.exception.ResourceNotFoundException;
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
import com.example.tama.security.SecurityUtils;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.repository.UserRepository;
import com.example.tama.workspace.repository.WorkspaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class ProjectService {
    private static final String ROLE_OWNER = "OWNER";
    private static final String ROLE_STAFF = "STAFF";

    private final ProjectRepository projects;
    private final ProjectMemberRepository projectMembers;
    private final WorkspaceRepository workspaces;
    private final UserRepository users;
    private final WorkspaceAccessGuard accessGuard;
    private final NotificationService notificationService;

    public ProjectService(ProjectRepository projects, ProjectMemberRepository projectMembers,
                          WorkspaceRepository workspaces, UserRepository users,
                          WorkspaceAccessGuard accessGuard, NotificationService notificationService) {
        this.projects = projects;
        this.projectMembers = projectMembers;
        this.workspaces = workspaces;
        this.users = users;
        this.accessGuard = accessGuard;
        this.notificationService = notificationService;
    }

    @Transactional
    public ProjectResponse create(CreateProjectRequest request) {
        requireText(request.name(), "Project name is required");
        UUID currentUserId = SecurityUtils.currentUserId();
        accessGuard.requireMember(request.workspaceId(), currentUserId);
        Workspace workspace = workspaces.findById(request.workspaceId())
                .orElseThrow(() -> new ResourceNotFoundException("Workspace", request.workspaceId()));
        User creator = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        String trimmedName = request.name().trim();
        Project existing = projects.findByWorkspaceIdAndNameIgnoreCase(workspace.getId(), trimmedName).orElse(null);
        if (existing != null) {
            if (existing.getArchivedAt() == null) {
                throw new BadRequestException("Project name already exists in this workspace");
            }
            existing.setName(trimmedName);
            existing.setDescription(request.description());
            existing.setColor(request.color());
            existing.setStatus(ProjectStatus.ACTIVE);
            existing.setArchivedAt(null);
            Project restored = projects.save(existing);
            ensureOwnerMembership(restored, creator);
            return toResponse(restored);
        }

        Project project = new Project();
        project.setWorkspace(workspace);
        project.setCreatedBy(creator);
        project.setName(trimmedName);
        project.setDescription(request.description());
        project.setColor(request.color());
        project.setStatus(ProjectStatus.ACTIVE);
        Project saved = projects.save(project);
        ensureOwnerMembership(saved, creator);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> findByWorkspace(UUID workspaceId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        accessGuard.requireMember(workspaceId, currentUserId);
        Map<UUID, Project> combined = new LinkedHashMap<>();
        for (Project p : projects.findByWorkspaceIdAndArchivedAtIsNullOrderByName(workspaceId)) {
            combined.put(p.getId(), p);
        }
        for (Project p : projectMembers.findActiveProjectsForUser(currentUserId)) {
            combined.putIfAbsent(p.getId(), p);
        }
        return combined.values().stream()
                .sorted(Comparator.comparing(Project::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ProjectService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectResponse findById(UUID id) {
        Project project = getProject(id);
        requireProjectAccess(project, SecurityUtils.currentUserId());
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse update(UUID id, UpdateProjectRequest request) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(id);
        requireProjectAccess(project, currentUserId);
        if (request.status() != null) {
            requireProjectOwner(project, currentUserId, "Only project owners can change project status");
        }
        if (request.name() != null) {
            requireText(request.name(), "Project name cannot be blank");
            project.setName(request.name().trim());
        }
        if (request.description() != null) project.setDescription(request.description());
        if (request.color() != null) project.setColor(request.color());
        if (request.status() != null) {
            project.setStatus(request.status());
            project.setArchivedAt(request.status() == ProjectStatus.ARCHIVED ? Instant.now() : null);
        }
        return toResponse(projects.save(project));
    }

    @Transactional
    public void delete(UUID id) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(id);
        requireProjectOwner(project, currentUserId, "Only project owners can delete this project");
        project.setStatus(ProjectStatus.ARCHIVED);
        project.setArchivedAt(Instant.now());
        projects.save(project);
    }

    @Transactional(readOnly = true)
    public List<ProjectMemberResponse> listMembers(UUID projectId) {
        Project project = getProject(projectId);
        requireProjectAccess(project, SecurityUtils.currentUserId());
        List<ProjectMember> members = projectMembers.findByProjectIdAndStatusInOrderByJoinedAtAsc(
                projectId, List.of(ProjectMemberStatus.ACCEPTED, ProjectMemberStatus.PENDING)
        );
        List<ProjectMemberResponse> responses = new ArrayList<>();
        boolean ownerPresent = false;
        UUID ownerId = project.getCreatedBy().getId();
        for (ProjectMember member : members) {
            if (member.getUser().getId().equals(ownerId)) ownerPresent = true;
            responses.add(toMemberResponse(member));
        }
        if (!ownerPresent) {
            User owner = project.getCreatedBy();
            responses.addFirst(new ProjectMemberResponse(
                    owner.getId(), project.getId(), owner.getId(), owner.getEmail(), owner.getFullName(),
                    owner.getAvatarUrl(), ROLE_OWNER, ProjectMemberStatus.ACCEPTED, project.getCreatedAt()
            ));
        }
        return responses;
    }

    @Transactional
    public ProjectMemberResponse addMember(UUID projectId, UUID userId) {
        return addMember(projectId, userId, ROLE_STAFF);
    }

    @Transactional
    public ProjectMemberResponse addMember(UUID projectId, UUID userId, String requestedRole) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectOwner(project, currentUserId, "Only project owners can invite members");

        if (userId == null) {
            throw new BadRequestException("User id is required");
        }
        if (project.getCreatedBy().getId().equals(userId) || currentUserId.equals(userId)) {
            throw new BadRequestException("User is already a member of this project");
        }
        String role = normalizeRole(requestedRole);

        User target = users.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));
        User actor = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        ensureOwnerMembership(project, project.getCreatedBy());

        ProjectMember existing = projectMembers.findByProjectIdAndUserId(projectId, userId).orElse(null);
        if (existing != null) {
            if (existing.getStatus() == ProjectMemberStatus.ACCEPTED) {
                throw new BadRequestException("User is already a member of this project");
            }
            if (existing.getStatus() == ProjectMemberStatus.PENDING) {
                throw new BadRequestException("Invitation has already been sent to this user");
            }
            existing.setRole(role);
            existing.setStatus(ProjectMemberStatus.PENDING);
            ProjectMember resent = projectMembers.save(existing);
            notifyProjectInvite(target, actor, project, resent.getId(), role);
            return toMemberResponse(resent);
        }

        ProjectMember member = new ProjectMember();
        member.setProject(project);
        member.setUser(target);
        member.setRole(role);
        member.setStatus(ProjectMemberStatus.PENDING);
        ProjectMember saved = projectMembers.save(member);

        notifyProjectInvite(target, actor, project, saved.getId(), role);
        return toMemberResponse(saved);
    }

    @Transactional
    public ProjectMemberResponse updateMemberRole(UUID projectId, UUID userId, String requestedRole) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectOwner(project, currentUserId, "Only project owners can change member roles");

        if (project.getCreatedBy().getId().equals(userId)) {
            throw new BadRequestException("Project creator must remain an Owner");
        }
        String role = normalizeRole(requestedRole);
        ProjectMember member = projectMembers.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Project member", userId));
        member.setRole(role);
        return toMemberResponse(projectMembers.save(member));
    }

    @Transactional
    public void leaveProject(UUID projectId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        if (project.getCreatedBy().getId().equals(currentUserId)) {
            throw new BadRequestException("Project creator cannot leave this project. Delete it instead.");
        }
        ProjectMember member = projectMembers.findByProjectIdAndUserId(projectId, currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Project member", currentUserId));
        projectMembers.delete(member);
    }

    @Transactional(readOnly = true)
    public List<ProjectMemberResponse> listMyPendingInvites() {
        UUID currentUserId = SecurityUtils.currentUserId();
        return projectMembers.findByUserIdAndStatusOrderByJoinedAtDesc(currentUserId, ProjectMemberStatus.PENDING)
                .stream()
                .filter(m -> m.getProject().getArchivedAt() == null)
                .map(ProjectService::toMemberResponse)
                .toList();
    }

    @Transactional
    public ProjectMemberResponse acceptInvite(UUID inviteId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        ProjectMember invite = projectMembers.findById(inviteId)
                .orElseThrow(() -> new ResourceNotFoundException("Project invitation", inviteId));
        if (!invite.getUser().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the invited user can accept this invitation");
        }
        if (invite.getStatus() != ProjectMemberStatus.PENDING) {
            throw new BadRequestException("Project invitation is no longer pending");
        }

        invite.setStatus(ProjectMemberStatus.ACCEPTED);
        ProjectMember saved = projectMembers.save(invite);
        notificationService.markByReferenceRead(currentUserId, saved.getId());

        Project project = saved.getProject();
        User owner = project.getCreatedBy();
        if (!owner.getId().equals(currentUserId)) {
            notificationService.notify(
                    owner,
                    saved.getUser(),
                    NotificationType.PROJECT_ACCEPTED,
                    "Project invitation accepted",
                    saved.getUser().getFullName() + " accepted your invitation to join \"" + project.getName() + "\".",
                    project.getId()
            );
        }
        return toMemberResponse(saved);
    }

    @Transactional
    public void declineInvite(UUID inviteId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        ProjectMember invite = projectMembers.findById(inviteId)
                .orElseThrow(() -> new ResourceNotFoundException("Project invitation", inviteId));
        if (!invite.getUser().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the invited user can decline this invitation");
        }
        if (invite.getStatus() != ProjectMemberStatus.PENDING) {
            throw new BadRequestException("Project invitation is no longer pending");
        }

        invite.setStatus(ProjectMemberStatus.DECLINED);
        projectMembers.save(invite);
        notificationService.markByReferenceRead(currentUserId, invite.getId());
    }

    @Transactional
    public void removeMember(UUID projectId, UUID userId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectOwner(project, currentUserId, "Only project owners can remove members");
        if (project.getCreatedBy().getId().equals(userId)) {
            throw new BadRequestException("Project creator cannot be removed");
        }
        ProjectMember member = projectMembers.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Project member", userId));
        projectMembers.delete(member);
    }

    private void notifyProjectInvite(User target, User actor, Project project, UUID inviteId, String role) {
        String roleLabel = ROLE_OWNER.equals(role) ? "Owner" : "Staff";
        notificationService.notify(
                target,
                actor,
                NotificationType.PROJECT_INVITE,
                "Invitation to join " + project.getName(),
                actor.getFullName() + " invited you to join \"" + project.getName() + "\" as " + roleLabel + ".",
                inviteId
        );
    }

    private void ensureOwnerMembership(Project project, User owner) {
        if (!projectMembers.existsByProjectIdAndUserId(project.getId(), owner.getId())) {
            ProjectMember ownerMember = new ProjectMember();
            ownerMember.setProject(project);
            ownerMember.setUser(owner);
            ownerMember.setRole(ROLE_OWNER);
            ownerMember.setStatus(ProjectMemberStatus.ACCEPTED);
            projectMembers.save(ownerMember);
        }
    }

    private boolean isProjectOwner(Project project, UUID userId) {
        if (project.getCreatedBy() != null && project.getCreatedBy().getId().equals(userId)) {
            return true;
        }
        return projectMembers.findByProjectIdAndUserId(project.getId(), userId)
                .filter(m -> m.getStatus() == ProjectMemberStatus.ACCEPTED)
                .map(m -> ROLE_OWNER.equalsIgnoreCase(m.getRole()))
                .orElse(false);
    }

    private void requireProjectOwner(Project project, UUID userId, String message) {
        if (!isProjectOwner(project, userId)) {
            throw new ForbiddenException(message);
        }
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

    private Project getProject(UUID id) {
        return projects.findById(id)
                .filter(project -> project.getArchivedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
    }

    private static String normalizeRole(String raw) {
        if (raw == null || raw.isBlank()) return ROLE_STAFF;
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (ROLE_OWNER.equals(upper)) return ROLE_OWNER;
        if (ROLE_STAFF.equals(upper) || "MEMBER".equals(upper)) return ROLE_STAFF;
        throw new BadRequestException("Role must be OWNER or STAFF");
    }

    private static void requireText(String value, String message) {
        if (value == null || value.isBlank()) throw new BadRequestException(message);
    }

    private static ProjectResponse toResponse(Project p) {
        return new ProjectResponse(
                p.getId(),
                p.getWorkspace().getId(),
                p.getName(),
                p.getDescription(),
                p.getColor(),
                p.getStatus(),
                p.getCreatedBy() == null ? null : p.getCreatedBy().getId(),
                p.getCreatedBy() == null ? null : p.getCreatedBy().getFullName(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }

    private static ProjectMemberResponse toMemberResponse(ProjectMember m) {
        User u = m.getUser();
        String displayRole = ROLE_OWNER.equalsIgnoreCase(m.getRole()) ? ROLE_OWNER : ROLE_STAFF;
        return new ProjectMemberResponse(
                m.getId(),
                m.getProject().getId(),
                u.getId(),
                u.getEmail(),
                u.getFullName(),
                u.getAvatarUrl(),
                displayRole,
                m.getStatus(),
                m.getJoinedAt()
        );
    }
}
