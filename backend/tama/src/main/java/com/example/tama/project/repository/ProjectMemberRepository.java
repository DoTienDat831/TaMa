package com.example.tama.project.repository;

import com.example.tama.entity.Project;
import com.example.tama.entity.ProjectMember;
import com.example.tama.entity.ProjectMemberStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectMemberRepository extends JpaRepository<ProjectMember, UUID> {
    @EntityGraph(attributePaths = {"user"})
    List<ProjectMember> findByProjectIdAndStatusInOrderByJoinedAtAsc(UUID projectId, Collection<ProjectMemberStatus> statuses);

    boolean existsByProjectIdAndUserId(UUID projectId, UUID userId);

    boolean existsByProjectIdAndUserIdAndStatus(UUID projectId, UUID userId, ProjectMemberStatus status);

    Optional<ProjectMember> findByProjectIdAndUserId(UUID projectId, UUID userId);

    @EntityGraph(attributePaths = {"project", "user"})
    List<ProjectMember> findByUserIdAndStatusOrderByJoinedAtDesc(UUID userId, ProjectMemberStatus status);

    @Query("""
            select p from ProjectMember pm
            join pm.project p
            join fetch p.createdBy
            where pm.user.id = :userId
              and pm.status = com.example.tama.entity.ProjectMemberStatus.ACCEPTED
              and p.archivedAt is null
            order by p.name asc
            """)
    List<Project> findActiveProjectsForUser(@Param("userId") UUID userId);

    @Query("""
            select pm.project.id from ProjectMember pm
            where pm.user.id = :userId
              and pm.status = com.example.tama.entity.ProjectMemberStatus.ACCEPTED
              and pm.project.archivedAt is null
            """)
    List<UUID> findActiveProjectIdsForUser(@Param("userId") UUID userId);
}
