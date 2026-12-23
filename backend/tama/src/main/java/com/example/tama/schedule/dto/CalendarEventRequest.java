package com.example.tama.schedule.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CalendarEventRequest(
        @NotNull(message = "Workspace id is required")
        UUID workspaceId,
        UUID createdByUserId,
        @NotBlank(message = "Event title is required")
        @Size(max = 240, message = "Event title must be at most 240 characters")
        String title,
        String description,
        @NotNull(message = "Event start time is required")
        Instant startAt,
        @NotNull(message = "Event end time is required")
        Instant endAt,
        @Size(max = 240, message = "Location must be at most 240 characters")
        String location,
        @Size(max = 30, message = "Color must be at most 30 characters")
        String color
) { }
