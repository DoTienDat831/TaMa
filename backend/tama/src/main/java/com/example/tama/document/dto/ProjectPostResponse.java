package com.example.tama.document.dto;

import com.example.tama.user.dto.UserSummaryResponse;

import java.time.Instant;
import java.util.UUID;

public record ProjectPostResponse(
        UUID id,
        UUID projectId,
        UserSummaryResponse author,
        String content,
        boolean hasFile,
        String fileName,
        String fileType,
        Long fileSize,
        boolean isImage,
        Instant createdAt
) { }
