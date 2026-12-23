package com.example.tama.message.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record SendMessageRequest(
        @NotNull(message = "Recipient id is required")
        UUID recipientId,

        @NotBlank(message = "Message content is required")
        @Size(max = 2000, message = "Message must be at most 2000 characters")
        String content
) { }
