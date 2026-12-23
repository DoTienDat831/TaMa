package com.example.tama.notification.dto;

import com.example.tama.entity.NotificationType;
import com.example.tama.user.dto.UserSummaryResponse;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        NotificationType type,
        String title,
        String body,
        UUID referenceId,
        UserSummaryResponse actor,
        Instant readAt,
        Instant createdAt
) { }
