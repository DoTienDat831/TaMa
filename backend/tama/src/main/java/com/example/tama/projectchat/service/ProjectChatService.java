package com.example.tama.projectchat.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMember;
import com.example.tama.entity.ProjectMemberStatus;
import com.example.tama.entity.ProjectMessage;
import com.example.tama.entity.User;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.project.repository.ProjectMemberRepository;
import com.example.tama.project.repository.ProjectRepository;
import com.example.tama.projectchat.dto.ProjectGroupChatSummary;
import com.example.tama.projectchat.dto.ProjectMessageResponse;
import com.example.tama.projectchat.dto.SendProjectMessageRequest;
import com.example.tama.projectchat.repository.ProjectMessageRepository;
import com.example.tama.security.SecurityUtils;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ProjectChatService {
    private final ProjectMessageRepository messages;
    private final ProjectRepository projects;
    private final ProjectMemberRepository projectMembers;
    private final UserRepository users;
    private final WorkspaceAccessGuard accessGuard;
    private final NotificationService notificationService;

    public ProjectChatService(
            ProjectMessageRepository messages,
            ProjectRepository projects,
            ProjectMemberRepository projectMembers,
            UserRepository users,
            WorkspaceAccessGuard accessGuard,
            NotificationService notificationService
    ) {
        this.messages = messages;
        this.projects = projects;
        this.projectMembers = projectMembers;
        this.users = users;
        this.accessGuard = accessGuard;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<ProjectGroupChatSummary> listGroupChats() {
        UUID currentUserId = SecurityUtils.currentUserId();
        List<Project> userProjects = projectMembers.findActiveProjectsForUser(currentUserId);
        List<ProjectGroupChatSummary> summaries = new ArrayList<>();

        for (Project project : userProjects) {
            List<User> acceptedUsers = getAcceptedParticipants(project);
            if (acceptedUsers.size() <= 1) continue;
            ProjectMessage last = messages.findTopByProjectIdOrderByCreatedAtDesc(project.getId()).orElse(null);
            summaries.add(new ProjectGroupChatSummary(
                    project.getId(),
                    project.getName(),
                    project.getColor(),
                    acceptedUsers.size(),
                    last == null ? null : last.getContent(),
                    last == null ? project.getUpdatedAt() : last.getCreatedAt()
            ));
        }
        return summaries;
    }

    @Transactional
    public List<ProjectMessageResponse> getMessages(UUID projectId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectAccess(project, currentUserId);
        notificationService.markByReferenceRead(currentUserId, projectId);
        return messages.findByProjectIdOrderByCreatedAtAsc(projectId).stream()
                .map(ProjectChatService::toResponse)
                .toList();
    }

    @Transactional
    public ProjectMessageResponse send(UUID projectId, SendProjectMessageRequest request) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Project project = getProject(projectId);
        requireProjectAccess(project, currentUserId);

        List<User> participants = getAcceptedParticipants(project);
        if (participants.size() <= 1) {
            throw new BadRequestException("Project group chat requires at least 2 accepted members");
        }
        if (request.content() == null || request.content().isBlank()) {
            throw new BadRequestException("Message content is required");
        }

        User sender = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        String trimmed = request.content().trim();
        ProjectMessage message = new ProjectMessage();
        message.setProject(project);
        message.setSender(sender);
        message.setContent(trimmed);
        ProjectMessage saved = messages.save(message);

        String preview = trimmed.length() > 140 ? trimmed.substring(0, 137) + "..." : trimmed;
        for (User participant : participants) {
            if (!participant.getId().equals(currentUserId)) {
                notificationService.notify(
                        participant,
                        sender,
                        NotificationType.PROJECT_MESSAGE,
                        project.getName() + " · " + sender.getFullName(),
                        preview,
                        project.getId()
                );
            }
        }
        return toResponse(saved);
    }

    private List<User> getAcceptedParticipants(Project project) {
        Map<UUID, User> byId = new LinkedHashMap<>();
        if (project.getCreatedBy() != null) {
            byId.put(project.getCreatedBy().getId(), project.getCreatedBy());
        }
        List<ProjectMember> accepted = projectMembers.findByProjectIdAndStatusInOrderByJoinedAtAsc(
                project.getId(), List.of(ProjectMemberStatus.ACCEPTED)
        );
        for (ProjectMember member : accepted) {
            byId.putIfAbsent(member.getUser().getId(), member.getUser());
        }
        return new ArrayList<>(byId.values());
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

    private static ProjectMessageResponse toResponse(ProjectMessage message) {
        User sender = message.getSender();
        UserSummaryResponse senderSummary = new UserSummaryResponse(
                sender.getId(), sender.getEmail(), sender.getFullName(), sender.getAvatarUrl()
        );
        return new ProjectMessageResponse(
                message.getId(),
                message.getProject().getId(),
                senderSummary,
                message.getContent(),
                message.getCreatedAt()
        );
    }
}
