package com.example.tama.task.dto;

import com.example.tama.entity.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CreateTaskRequest(
        @NotNull(message = "Workspace id is required")
        UUID workspaceId,
        UUID projectId,
        UUID createdByUserId,
        UUID assigneeId,
        @NotBlank(message = "Task title is required")
        @Size(max = 240, message = "Task title must be at most 240 characters")
        String title,
        String description,
        @NotNull(message = "Task deadline is required")
        Instant dueAt,
        TaskPriority priority,
        @Size(max = 30, message = "Color must be at most 30 characters")
        String color
) { }
