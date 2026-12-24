package com.example.tama.friend.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.entity.Friendship;
import com.example.tama.entity.FriendshipStatus;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.User;
import com.example.tama.friend.dto.FriendshipResponse;
import com.example.tama.friend.repository.FriendshipRepository;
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

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FriendServiceTest {
    @Mock private FriendshipRepository friendships;
    @Mock private UserRepository users;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private FriendService service;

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
    void sendRequestCreatesFriendshipAndNotifiesAddressee() {
        UUID addresseeId = UUID.randomUUID();
        User requester = new User();
        requester.setId(currentUserId);
        requester.setFullName("Alice");
        requester.setEmail("alice@example.com");

        User addressee = new User();
        addressee.setId(addresseeId);
        addressee.setFullName("Bob");
        addressee.setEmail("bob@example.com");

        UUID friendshipId = UUID.randomUUID();
        when(users.findById(currentUserId)).thenReturn(Optional.of(requester));
        when(users.findById(addresseeId)).thenReturn(Optional.of(addressee));
        when(friendships.findBetween(currentUserId, addresseeId)).thenReturn(Optional.empty());
        when(friendships.save(any(Friendship.class))).thenAnswer(inv -> {
            Friendship saved = inv.getArgument(0);
            saved.setId(friendshipId);
            return saved;
        });

        FriendshipResponse response = service.sendRequest(addresseeId);

        assertThat(response.status()).isEqualTo(FriendshipStatus.PENDING);
        assertThat(response.incoming()).isFalse();
        assertThat(response.peer().id()).isEqualTo(addresseeId);
        verify(notificationService).notify(
                eq(addressee),
                eq(requester),
                eq(NotificationType.FRIEND_REQUEST),
                eq("New friend request"),
                contains("Alice"),
                eq(friendshipId)
        );
    }

    @Test
    void acceptMarksAcceptedAndNotifiesRequester() {
        UUID requesterId = UUID.randomUUID();
        UUID friendshipId = UUID.randomUUID();
        User requester = new User();
        requester.setId(requesterId);
        requester.setFullName("Alice");
        requester.setEmail("alice@example.com");

        User addressee = new User();
        addressee.setId(currentUserId);
        addressee.setFullName("Bob");
        addressee.setEmail("bob@example.com");

        Friendship pending = new Friendship();
        pending.setId(friendshipId);
        pending.setRequester(requester);
        pending.setAddressee(addressee);
        pending.setStatus(FriendshipStatus.PENDING);

        when(friendships.findById(friendshipId)).thenReturn(Optional.of(pending));
        when(friendships.save(any(Friendship.class))).thenAnswer(inv -> inv.getArgument(0));

        FriendshipResponse response = service.accept(friendshipId);

        assertThat(response.status()).isEqualTo(FriendshipStatus.ACCEPTED);
        verify(notificationService).markByReferenceRead(currentUserId, friendshipId);
        verify(notificationService).notify(
                eq(requester),
                eq(addressee),
                eq(NotificationType.FRIEND_ACCEPTED),
                eq("Friend request accepted"),
                contains("Bob"),
                eq(currentUserId)
        );
    }

    @Test
    void sendRequestRejectsSelf() {
        assertThatThrownBy(() -> service.sendRequest(currentUserId))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void acceptRejectsNonAddressee() {
        UUID friendshipId = UUID.randomUUID();
        User requester = new User();
        requester.setId(currentUserId);
        User addressee = new User();
        addressee.setId(UUID.randomUUID());

        Friendship pending = new Friendship();
        pending.setId(friendshipId);
        pending.setRequester(requester);
        pending.setAddressee(addressee);
        pending.setStatus(FriendshipStatus.PENDING);

        when(friendships.findById(friendshipId)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.accept(friendshipId))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void unfriendDeletesFriendshipForParticipant() {
        UUID friendshipId = UUID.randomUUID();
        User requester = new User();
        requester.setId(currentUserId);
        User addressee = new User();
        addressee.setId(UUID.randomUUID());

        Friendship accepted = new Friendship();
        accepted.setId(friendshipId);
        accepted.setRequester(requester);
        accepted.setAddressee(addressee);
        accepted.setStatus(FriendshipStatus.ACCEPTED);

        when(friendships.findById(friendshipId)).thenReturn(Optional.of(accepted));

        service.unfriend(friendshipId);

        verify(friendships).delete(accepted);
    }
}
