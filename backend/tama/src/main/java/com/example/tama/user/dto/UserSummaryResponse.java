package com.example.tama.user.dto;

import java.util.UUID;

public record UserSummaryResponse(UUID id, String email, String fullName, String avatarUrl) { }
