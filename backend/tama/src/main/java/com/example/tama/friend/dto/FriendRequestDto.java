package com.example.tama.friend.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record FriendRequestDto(
        @NotNull(message = "User id is required")
        UUID addresseeId
) { }
