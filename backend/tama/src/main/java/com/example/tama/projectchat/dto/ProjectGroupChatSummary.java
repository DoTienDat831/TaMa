package com.example.tama.projectchat.dto;

import java.time.Instant;
import java.util.UUID;

public record ProjectGroupChatSummary(
        UUID projectId,
        String projectName,
        String projectColor,
        int memberCount,
        String lastMessage,
        Instant lastMessageAt
) { }
