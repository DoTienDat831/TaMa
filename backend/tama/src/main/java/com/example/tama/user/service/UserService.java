package com.example.tama.user.service;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ResourceNotFoundException;
import com.example.tama.entity.User;
import com.example.tama.security.SecurityUtils;
import com.example.tama.security.WorkspaceAccessGuard;
import com.example.tama.user.dto.CreateUserRequest;
import com.example.tama.user.dto.UpdateProfileRequest;
import com.example.tama.user.dto.UserResponse;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class UserService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final WorkspaceAccessGuard accessGuard;

    public UserService(UserRepository users, PasswordEncoder passwordEncoder, WorkspaceAccessGuard accessGuard) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.accessGuard = accessGuard;
    }

    @Transactional
    public UserResponse create(CreateUserRequest request) {
        if (request.email() == null || !EMAIL_PATTERN.matcher(request.email().trim()).matches()) {
            throw new BadRequestException("A valid email is required");
        }
        if (request.password() == null || request.password().length() < 8) {
            throw new BadRequestException("Password must contain at least 8 characters");
        }
        if (request.fullName() == null || request.fullName().isBlank()) {
            throw new BadRequestException("Full name is required");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.findByEmailIgnoreCase(email).isPresent()) throw new BadRequestException("Email is already registered");
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        return toResponse(users.save(user));
    }

    @Transactional(readOnly = true)
    public UserResponse findById(UUID id) {
        accessGuard.requireSelf(id, SecurityUtils.currentUserId());
        return users.findById(id).map(UserService::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("User", id));
    }

    @Transactional
    public UserResponse updateMyProfile(UpdateProfileRequest request) {
        UUID currentUserId = SecurityUtils.currentUserId();
        User user = users.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));

        if (request.fullName() != null) {
            if (request.fullName().isBlank()) {
                throw new BadRequestException("Full name cannot be blank");
            }
            user.setFullName(request.fullName().trim());
        }

        if (Boolean.TRUE.equals(request.clearAvatar())) {
            user.setAvatarUrl(null);
        } else if (request.avatarUrl() != null) {
            String trimmed = request.avatarUrl().trim();
            if (trimmed.isEmpty()) {
                user.setAvatarUrl(null);
            } else {
                String lower = trimmed.toLowerCase(Locale.ROOT);
                if (!lower.startsWith("https://") && !lower.startsWith("http://") && !lower.startsWith("data:image/")) {
                    throw new BadRequestException("Avatar must be an image upload or http(s) URL");
                }
                user.setAvatarUrl(trimmed);
            }
        }

        return toResponse(users.save(user));
    }

    @Transactional(readOnly = true)
    public List<UserSummaryResponse> search(String query) {
        String trimmed = query == null ? "" : query.trim();
        if (trimmed.isEmpty()) {
            return List.of();
        }
        UUID currentUserId = SecurityUtils.currentUserId();
        return users.searchUsers(trimmed, currentUserId, PageRequest.of(0, 15)).stream()
                .map(user -> new UserSummaryResponse(user.getId(), user.getEmail(), user.getFullName(), user.getAvatarUrl()))
                .toList();
    }

    private static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getAvatarUrl(), user.getCreatedAt());
    }
}
