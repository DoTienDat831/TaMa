package com.example.tama.message.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.entity.DirectMessage;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.User;
import com.example.tama.message.dto.ConversationSummaryResponse;
import com.example.tama.message.dto.MessageResponse;
import com.example.tama.message.dto.SendMessageRequest;
import com.example.tama.message.repository.DirectMessageRepository;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MessageServiceTest {
    @Mock private DirectMessageRepository messages;
    @Mock private UserRepository users;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private MessageService service;

    private UUID currentUserId;

    @BeforeEach
    void setUpAuth() {
        currentUserId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(currentUserId, null, List.of())
        );
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void sendRejectsMessagingYourself() {
        assertThatThrownBy(() -> service.send(new SendMessageRequest(currentUserId, "Hello")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void sendPersistsTrimmedDirectMessage() {
        UUID peerId = UUID.randomUUID();
        User sender = new User();
        sender.setId(currentUserId);
        sender.setFullName("Sender");
        User recipient = new User();
        recipient.setId(peerId);

        when(users.findById(currentUserId)).thenReturn(Optional.of(sender));
        when(users.findById(peerId)).thenReturn(Optional.of(recipient));
        when(messages.save(any(DirectMessage.class))).thenAnswer(inv -> {
            DirectMessage dm = inv.getArgument(0);
            dm.setId(UUID.randomUUID());
            dm.setCreatedAt(Instant.now());
            return dm;
        });

        MessageResponse response = service.send(new SendMessageRequest(peerId, "  Hi there!  "));

        assertThat(response.senderId()).isEqualTo(currentUserId);
        assertThat(response.recipientId()).isEqualTo(peerId);
        assertThat(response.content()).isEqualTo("Hi there!");
        verify(notificationService).notify(
                eq(recipient),
                eq(sender),
                eq(NotificationType.NEW_MESSAGE),
                eq("New message from Sender"),
                eq("Hi there!"),
                eq(currentUserId)
        );
    }

    @Test
    void listConversationsGroupsByPeerAndCountsUnread() {
        UUID peerId = UUID.randomUUID();
        User me = new User();
        me.setId(currentUserId);
        me.setFullName("Me");
        me.setEmail("me@example.com");

        User peer = new User();
        peer.setId(peerId);
        peer.setFullName("Alice");
        peer.setEmail("alice@example.com");

        DirectMessage newer = new DirectMessage();
        newer.setId(UUID.randomUUID());
        newer.setSender(peer);
        newer.setRecipient(me);
        newer.setContent("Second unread");
        newer.setCreatedAt(Instant.now());

        DirectMessage older = new DirectMessage();
        older.setId(UUID.randomUUID());
        older.setSender(peer);
        older.setRecipient(me);
        older.setContent("First unread");
        older.setCreatedAt(Instant.now().minusSeconds(60));

        when(messages.findAllForUserWithPeers(currentUserId)).thenReturn(List.of(newer, older));

        List<ConversationSummaryResponse> conversations = service.listConversations();

        assertThat(conversations).hasSize(1);
        assertThat(conversations.getFirst().peer().fullName()).isEqualTo("Alice");
        assertThat(conversations.getFirst().lastMessage()).isEqualTo("Second unread");
        assertThat(conversations.getFirst().unreadCount()).isEqualTo(2);
    }

    @Test
    void getConversationMarksIncomingMessagesRead() {
        UUID peerId = UUID.randomUUID();
        when(users.existsById(peerId)).thenReturn(true);
        when(messages.findConversation(currentUserId, peerId)).thenReturn(List.of());

        List<MessageResponse> thread = service.getConversation(peerId);

        assertThat(thread).isEmpty();
        verify(messages).markConversationRead(eq(peerId), eq(currentUserId), any(Instant.class));
    }
}
