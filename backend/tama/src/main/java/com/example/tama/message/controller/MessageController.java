package com.example.tama.message.controller;

import com.example.tama.message.dto.ConversationSummaryResponse;
import com.example.tama.message.dto.MessageResponse;
import com.example.tama.message.dto.SendMessageRequest;
import com.example.tama.message.service.MessageService;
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
@RequestMapping("/api/messages")
public class MessageController {
    private final MessageService service;

    public MessageController(MessageService service) {
        this.service = service;
    }

    @GetMapping("/conversations")
    public List<ConversationSummaryResponse> listConversations() {
        return service.listConversations();
    }

    @GetMapping("/with/{peerUserId}")
    public List<MessageResponse> getConversation(@PathVariable UUID peerUserId) {
        return service.getConversation(peerUserId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse send(@Valid @RequestBody SendMessageRequest request) {
        return service.send(request);
    }
}
