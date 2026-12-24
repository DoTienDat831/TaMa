package com.example.tama.project.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdateProjectMemberRoleRequest(
        @NotBlank(message = "Role is required")
        String role
) { }
