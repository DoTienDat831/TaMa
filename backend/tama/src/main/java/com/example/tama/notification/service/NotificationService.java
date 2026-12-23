package com.example.tama.notification.service;

import com.example.tama.entity.AppNotification;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.User;
import com.example.tama.notification.dto.NotificationResponse;
import com.example.tama.notification.repository.AppNotificationRepository;
import com.example.tama.security.SecurityUtils;
import com.example.tama.user.dto.UserSummaryResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {
    private final AppNotificationRepository notifications;

    public NotificationService(AppNotificationRepository notifications) {
        this.notifications = notifications;
    }

    @Transactional
    public void notify(
            User recipient,
            User actor,
            NotificationType type,
            String title,
            String body,
            UUID referenceId
    ) {
        AppNotification notification = new AppNotification();
        notification.setRecipient(recipient);
        notification.setActor(actor);
        notification.setType(type);
        notification.setTitle(title);
        notification.setBody(body);
        notification.setReferenceId(referenceId);
        notifications.save(notification);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> listForCurrentUser() {
        UUID currentUserId = SecurityUtils.currentUserId();
        return notifications.findTop50ByRecipientIdOrderByCreatedAtDesc(currentUserId).stream()
                .map(NotificationService::toResponse)
                .toList();
    }

    @Transactional
    public void markRead(UUID id) {
        notifications.markRead(id, SecurityUtils.currentUserId(), Instant.now());
    }

    @Transactional
    public void markAllRead() {
        notifications.markAllRead(SecurityUtils.currentUserId(), Instant.now());
    }

    @Transactional
    public void markByReferenceRead(UUID recipientId, UUID referenceId) {
        notifications.markByReferenceRead(recipientId, referenceId, Instant.now());
    }

    private static NotificationResponse toResponse(AppNotification n) {
        User actor = n.getActor();
        UserSummaryResponse actorSummary = actor == null ? null : new UserSummaryResponse(
                actor.getId(), actor.getEmail(), actor.getFullName(), actor.getAvatarUrl()
        );
        return new NotificationResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getBody(),
                n.getReferenceId(),
                actorSummary,
                n.getReadAt(),
                n.getCreatedAt()
        );
    }
}
