package com.example.tama.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @Size(max = 120, message = "Full name must be at most 120 characters")
        String fullName,
        @Size(max = 500_000, message = "Avatar data is too large")
        String avatarUrl,
        Boolean clearAvatar
) { }
