package com.example.tama.message.dto;

import com.example.tama.user.dto.UserSummaryResponse;

import java.time.Instant;

public record ConversationSummaryResponse(
        UserSummaryResponse peer,
        String lastMessage,
        Instant lastMessageAt,
        long unreadCount
) { }
