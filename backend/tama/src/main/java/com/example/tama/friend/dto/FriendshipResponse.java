package com.example.tama.friend.dto;

import com.example.tama.entity.FriendshipStatus;
import com.example.tama.user.dto.UserSummaryResponse;

import java.time.Instant;
import java.util.UUID;

public record FriendshipResponse(
        UUID id,
        UserSummaryResponse peer,
        FriendshipStatus status,
        boolean incoming,
        Instant createdAt,
        Instant updatedAt
) { }
