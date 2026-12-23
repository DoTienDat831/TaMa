package com.example.tama.message.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.entity.DirectMessage;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.User;
import com.example.tama.message.dto.ConversationSummaryResponse;
import com.example.tama.message.dto.MessageResponse;
import com.example.tama.message.dto.SendMessageRequest;
import com.example.tama.message.repository.DirectMessageRepository;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.security.SecurityUtils;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class MessageService {
    private final DirectMessageRepository messages;
    private final UserRepository users;
    private final NotificationService notificationService;

    public MessageService(
            DirectMessageRepository messages,
            UserRepository users,
            NotificationService notificationService
    ) {
        this.messages = messages;
        this.users = users;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<ConversationSummaryResponse> listConversations() {
        UUID currentUserId = SecurityUtils.currentUserId();
        List<DirectMessage> all = messages.findAllForUserWithPeers(currentUserId);
        Map<UUID, ConversationAccumulator> grouped = new LinkedHashMap<>();

        for (DirectMessage message : all) {
            boolean incoming = message.getRecipient().getId().equals(currentUserId);
            User peer = incoming ? message.getSender() : message.getRecipient();
            ConversationAccumulator acc = grouped.computeIfAbsent(peer.getId(), ignored ->
                    new ConversationAccumulator(peer, message.getContent(), message.getCreatedAt())
            );
            if (incoming && message.getReadAt() == null) {
                acc.unreadCount++;
            }
        }

        List<ConversationSummaryResponse> result = new ArrayList<>(grouped.size());
        for (ConversationAccumulator acc : grouped.values()) {
            UserSummaryResponse peerSummary = new UserSummaryResponse(
                    acc.peer.getId(),
                    acc.peer.getEmail(),
                    acc.peer.getFullName(),
                    acc.peer.getAvatarUrl()
            );
            result.add(new ConversationSummaryResponse(peerSummary, acc.lastMessage, acc.lastMessageAt, acc.unreadCount));
        }
        return result;
    }

    @Transactional
    public List<MessageResponse> getConversation(UUID peerUserId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        if (currentUserId.equals(peerUserId)) {
            throw new BadRequestException("Cannot open a conversation with yourself");
        }
        if (!users.existsById(peerUserId)) {
            throw new ResourceNotFoundException("User", peerUserId);
        }
        messages.markConversationRead(peerUserId, currentUserId, Instant.now());
        notificationService.markByReferenceRead(currentUserId, peerUserId);
        return messages.findConversation(currentUserId, peerUserId).stream()
                .map(MessageService::toResponse)
                .toList();
    }

    @Transactional
    public MessageResponse send(SendMessageRequest request) {
        UUID currentUserId = SecurityUtils.currentUserId();
        if (request.recipientId() == null) {
            throw new BadRequestException("Recipient id is required");
        }
        if (currentUserId.equals(request.recipientId())) {
            throw new BadRequestException("You cannot send a message to yourself");
        }
        if (request.content() == null || request.content().isBlank()) {
            throw new BadRequestException("Message content is required");
        }
        User sender = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));
        User recipient = users.findById(request.recipientId())
                .orElseThrow(() -> new ResourceNotFoundException("User", request.recipientId()));

        DirectMessage message = new DirectMessage();
        message.setSender(sender);
        message.setRecipient(recipient);
        String trimmed = request.content().trim();
        message.setContent(trimmed);
        DirectMessage saved = messages.save(message);

        String preview = trimmed.length() > 140 ? trimmed.substring(0, 137) + "..." : trimmed;
        notificationService.notify(
                recipient,
                sender,
                NotificationType.NEW_MESSAGE,
                "New message from " + sender.getFullName(),
                preview,
                sender.getId()
        );
        return toResponse(saved);
    }

    private static MessageResponse toResponse(DirectMessage message) {
        return new MessageResponse(
                message.getId(),
                message.getSender().getId(),
                message.getRecipient().getId(),
                message.getContent(),
                message.getReadAt(),
                message.getCreatedAt()
        );
    }

    private static final class ConversationAccumulator {
        private final User peer;
        private final String lastMessage;
        private final Instant lastMessageAt;
        private long unreadCount;

        private ConversationAccumulator(User peer, String lastMessage, Instant lastMessageAt) {
            this.peer = peer;
            this.lastMessage = lastMessage;
            this.lastMessageAt = lastMessageAt;
        }
    }
}
