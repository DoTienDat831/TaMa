package com.example.tama.task.dto;

import com.example.tama.entity.TaskPriority;
import com.example.tama.entity.TaskStatus;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record UpdateTaskRequest(
        @Size(max = 240, message = "Task title must be at most 240 characters")
        String title,
        String description,
        Instant dueAt,
        TaskStatus status,
        TaskPriority priority,
        UUID projectId,
        Boolean clearProject,
        UUID assigneeId,
        Boolean clearAssignee,
        @Size(max = 30, message = "Color must be at most 30 characters")
        String color
) { }
