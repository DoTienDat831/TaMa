package com.example.tama.auth.dto;

import com.example.tama.user.dto.UserResponse;

public record LoginResponse(String token, UserResponse user) { }
