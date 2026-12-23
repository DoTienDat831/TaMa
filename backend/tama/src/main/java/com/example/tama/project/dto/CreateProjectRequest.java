package com.example.tama.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateProjectRequest(
        @NotNull(message = "Workspace id is required")
        UUID workspaceId,
        UUID createdByUserId,
        @NotBlank(message = "Project name is required")
        @Size(max = 120, message = "Project name must be at most 120 characters")
        String name,
        String description,
        @Size(max = 30, message = "Color must be at most 30 characters")
        String color
) { }
