package com.example.tama.security;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.workspace.repository.WorkspaceMemberRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkspaceAccessGuardTest {
    @Mock
    private WorkspaceMemberRepository memberRepository;

    @InjectMocks
    private WorkspaceAccessGuard guard;

    @Test
    void requireMemberPassesWhenMemberExists() {
        UUID workspaceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(memberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId)).thenReturn(true);

        assertThatCode(() -> guard.requireMember(workspaceId, userId)).doesNotThrowAnyException();
    }

    @Test
    void requireMemberThrowsForbiddenWhenNotMember() {
        UUID workspaceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(memberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId)).thenReturn(false);

        assertThatThrownBy(() -> guard.requireMember(workspaceId, userId))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void requireMemberThrowsBadRequestWhenWorkspaceNull() {
        assertThatThrownBy(() -> guard.requireMember(null, UUID.randomUUID()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void requireSelfValidatesMatchingUser() {
        UUID userId = UUID.randomUUID();
        UUID otherId = UUID.randomUUID();

        assertThatCode(() -> guard.requireSelf(userId, userId)).doesNotThrowAnyException();
        assertThatThrownBy(() -> guard.requireSelf(otherId, userId))
                .isInstanceOf(ForbiddenException.class);
    }
}
