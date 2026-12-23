package com.example.tama.workspace.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateWorkspaceRequest(
        @NotBlank(message = "Workspace name is required")
        @Size(max = 120, message = "Workspace name must be at most 120 characters")
        String name,
        UUID createdByUserId
) { }
