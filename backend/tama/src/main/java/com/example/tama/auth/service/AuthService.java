package com.example.tama.auth.service;

import com.example.tama.auth.dto.LoginRequest;
import com.example.tama.auth.dto.LoginResponse;
import com.example.tama.common.exception.UnauthorizedException;
import com.example.tama.entity.User;
import com.example.tama.security.JwtService;
import com.example.tama.user.dto.UserResponse;
import com.example.tama.user.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        if (request.email() == null || request.password() == null) {
            throw new UnauthorizedException("Invalid email or password");
        }

        User user = users.findByEmailIgnoreCase(request.email().trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new LoginResponse(token, toResponse(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me(UUID userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("Invalid session"));
        return toResponse(user);
    }

    private static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(),
                user.getAvatarUrl(), user.getCreatedAt());
    }
}
