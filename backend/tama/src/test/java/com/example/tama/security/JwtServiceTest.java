package com.example.tama.security;

import com.example.tama.entity.User;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {
    private static final String VALID_SECRET = "0123456789abcdef0123456789abcdef";

    @Test
    void generateAndExtractUserIdRoundTrip() {
        JwtService jwtService = new JwtService(VALID_SECRET, 60_000);
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setEmail("alice@example.com");

        String token = jwtService.generateToken(user);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractUserId(token)).isEqualTo(userId);
    }

    @Test
    void extractUserIdRejectsTamperedToken() {
        JwtService jwtService = new JwtService(VALID_SECRET, 60_000);

        assertThatThrownBy(() -> jwtService.extractUserId("not-a-valid-jwt"))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void constructorRejectsShortSecret() {
        assertThatThrownBy(() -> new JwtService("too-short", 60_000))
                .isInstanceOf(IllegalStateException.class);
    }
}
