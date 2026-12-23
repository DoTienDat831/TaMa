package com.example.tama.projectchat.controller;

import com.example.tama.projectchat.dto.ProjectGroupChatSummary;
import com.example.tama.projectchat.dto.ProjectMessageResponse;
import com.example.tama.projectchat.dto.SendProjectMessageRequest;
import com.example.tama.projectchat.service.ProjectChatService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class ProjectChatController {
    private final ProjectChatService service;

    public ProjectChatController(ProjectChatService service) {
        this.service = service;
    }

    @GetMapping("/group-chats")
    public List<ProjectGroupChatSummary> listGroupChats() {
        return service.listGroupChats();
    }

    @GetMapping("/{projectId}/messages")
    public List<ProjectMessageResponse> getMessages(@PathVariable UUID projectId) {
        return service.getMessages(projectId);
    }

    @PostMapping("/{projectId}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectMessageResponse send(
            @PathVariable UUID projectId,
            @Valid @RequestBody SendProjectMessageRequest request
    ) {
        return service.send(projectId, request);
    }
}
