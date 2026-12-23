package com.example.tama.project.dto;

import com.example.tama.entity.ProjectMemberStatus;

import java.time.Instant;
import java.util.UUID;

public record ProjectMemberResponse(
        UUID id,
        UUID projectId,
        UUID userId,
        String email,
        String fullName,
        String avatarUrl,
        String role,
        ProjectMemberStatus status,
        Instant joinedAt
) { }
