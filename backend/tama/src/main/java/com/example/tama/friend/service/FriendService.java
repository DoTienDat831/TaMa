package com.example.tama.friend.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.entity.Friendship;
import com.example.tama.entity.FriendshipStatus;
import com.example.tama.entity.NotificationType;
import com.example.tama.entity.User;
import com.example.tama.friend.dto.FriendshipResponse;
import com.example.tama.friend.repository.FriendshipRepository;
import com.example.tama.notification.service.NotificationService;
import com.example.tama.security.SecurityUtils;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class FriendService {
    private final FriendshipRepository friendships;
    private final UserRepository users;
    private final NotificationService notificationService;

    public FriendService(
            FriendshipRepository friendships,
            UserRepository users,
            NotificationService notificationService
    ) {
        this.friendships = friendships;
        this.users = users;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<FriendshipResponse> listForCurrentUser() {
        UUID currentUserId = SecurityUtils.currentUserId();
        return friendships.findAllForUser(currentUserId).stream()
                .filter(f -> f.getStatus() != FriendshipStatus.DECLINED)
                .map(f -> toResponse(f, currentUserId))
                .toList();
    }

    @Transactional
    public FriendshipResponse sendRequest(UUID addresseeId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        if (addresseeId == null) {
            throw new BadRequestException("User id is required");
        }
        if (currentUserId.equals(addresseeId)) {
            throw new BadRequestException("You cannot add yourself as a friend");
        }

        User requester = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));
        User addressee = users.findById(addresseeId)
                .orElseThrow(() -> new ResourceNotFoundException("User", addresseeId));

        Friendship existing = friendships.findBetween(currentUserId, addresseeId).orElse(null);
        if (existing != null) {
            if (existing.getStatus() == FriendshipStatus.ACCEPTED) {
                throw new BadRequestException("You are already friends");
            }
            if (existing.getStatus() == FriendshipStatus.PENDING) {
                if (existing.getAddressee().getId().equals(currentUserId)) {
                    return accept(existing.getId());
                }
                throw new BadRequestException("Friend request already sent");
            }
            // Previously declined -> allow re-sending
            existing.setRequester(requester);
            existing.setAddressee(addressee);
            existing.setStatus(FriendshipStatus.PENDING);
            Friendship saved = friendships.save(existing);
            notifyFriendRequest(addressee, requester, saved.getId());
            return toResponse(saved, currentUserId);
        }

        Friendship friendship = new Friendship();
        friendship.setRequester(requester);
        friendship.setAddressee(addressee);
        friendship.setStatus(FriendshipStatus.PENDING);
        Friendship saved = friendships.save(friendship);
        notifyFriendRequest(addressee, requester, saved.getId());
        return toResponse(saved, currentUserId);
    }

    @Transactional
    public FriendshipResponse accept(UUID friendshipId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Friendship friendship = friendships.findById(friendshipId)
                .orElseThrow(() -> new ResourceNotFoundException("Friend request", friendshipId));
        if (!friendship.getAddressee().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the recipient can accept this friend request");
        }
        if (friendship.getStatus() != FriendshipStatus.PENDING) {
            throw new BadRequestException("Friend request is no longer pending");
        }

        friendship.setStatus(FriendshipStatus.ACCEPTED);
        Friendship saved = friendships.save(friendship);
        notificationService.markByReferenceRead(currentUserId, saved.getId());
        notificationService.notify(
                saved.getRequester(),
                saved.getAddressee(),
                NotificationType.FRIEND_ACCEPTED,
                "Friend request accepted",
                saved.getAddressee().getFullName() + " accepted your friend request.",
                saved.getAddressee().getId()
        );
        return toResponse(saved, currentUserId);
    }

    @Transactional
    public FriendshipResponse decline(UUID friendshipId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Friendship friendship = friendships.findById(friendshipId)
                .orElseThrow(() -> new ResourceNotFoundException("Friend request", friendshipId));
        if (!friendship.getAddressee().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the recipient can decline this friend request");
        }
        if (friendship.getStatus() != FriendshipStatus.PENDING) {
            throw new BadRequestException("Friend request is no longer pending");
        }

        friendship.setStatus(FriendshipStatus.DECLINED);
        Friendship saved = friendships.save(friendship);
        notificationService.markByReferenceRead(currentUserId, saved.getId());
        return toResponse(saved, currentUserId);
    }

    @Transactional
    public void unfriend(UUID friendshipId) {
        UUID currentUserId = SecurityUtils.currentUserId();
        Friendship friendship = friendships.findById(friendshipId)
                .orElseThrow(() -> new ResourceNotFoundException("Friendship", friendshipId));
        boolean isParticipant = friendship.getRequester().getId().equals(currentUserId)
                || friendship.getAddressee().getId().equals(currentUserId);
        if (!isParticipant) {
            throw new ForbiddenException("You do not have permission to remove this friendship");
        }
        friendships.delete(friendship);
    }

    private void notifyFriendRequest(User addressee, User requester, UUID friendshipId) {
        notificationService.notify(
                addressee,
                requester,
                NotificationType.FRIEND_REQUEST,
                "New friend request",
                requester.getFullName() + " sent you a friend request.",
                friendshipId
        );
    }

    private static FriendshipResponse toResponse(Friendship friendship, UUID currentUserId) {
        boolean incoming = friendship.getAddressee().getId().equals(currentUserId);
        User peer = incoming ? friendship.getRequester() : friendship.getAddressee();
        UserSummaryResponse peerSummary = new UserSummaryResponse(
                peer.getId(), peer.getEmail(), peer.getFullName(), peer.getAvatarUrl()
        );
        return new FriendshipResponse(
                friendship.getId(),
                peerSummary,
                friendship.getStatus(),
                incoming,
                friendship.getCreatedAt(),
                friendship.getUpdatedAt()
        );
    }
}
