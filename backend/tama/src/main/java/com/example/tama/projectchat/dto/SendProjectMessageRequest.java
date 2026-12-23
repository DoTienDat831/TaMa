package com.example.tama.projectchat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendProjectMessageRequest(
        @NotBlank(message = "Message content is required")
        @Size(max = 2000, message = "Message must be at most 2000 characters")
        String content
) { }
