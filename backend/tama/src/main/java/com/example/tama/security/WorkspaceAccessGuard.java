package com.example.tama.security;

import com.example.tama.common.exception.BadRequestException;
import com.example.tama.common.exception.ForbiddenException;
import com.example.tama.workspace.repository.WorkspaceMemberRepository;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class WorkspaceAccessGuard {
    private final WorkspaceMemberRepository memberRepository;

    public WorkspaceAccessGuard(WorkspaceMemberRepository memberRepository) {
        this.memberRepository = memberRepository;
    }

    public void requireMember(UUID workspaceId, UUID userId) {
        if (workspaceId == null) {
            throw new BadRequestException("Workspace id is required");
        }
        if (!memberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId)) {
            throw new ForbiddenException("You do not have access to this workspace");
        }
    }

    public void requireSelf(UUID targetUserId, UUID currentUserId) {
        if (targetUserId == null || !currentUserId.equals(targetUserId)) {
            throw new ForbiddenException("You do not have access to this user resource");
        }
    }
}
