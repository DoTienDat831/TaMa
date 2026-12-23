package com.example.tama.projectchat.dto;

import com.example.tama.user.dto.UserSummaryResponse;

import java.time.Instant;
import java.util.UUID;

public record ProjectMessageResponse(
        UUID id,
        UUID projectId,
        UserSummaryResponse sender,
        String content,
        Instant createdAt
) { }
