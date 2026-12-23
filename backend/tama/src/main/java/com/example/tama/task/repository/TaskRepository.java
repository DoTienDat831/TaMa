package com.example.tama.task.repository;

import com.example.tama.entity.Task;
import com.example.tama.entity.TaskStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<Task, UUID> {
    @EntityGraph(attributePaths = {"project", "assignee"})
    List<Task> findByWorkspaceIdAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(UUID workspaceId);

    @EntityGraph(attributePaths = {"project", "assignee"})
    List<Task> findByProjectIdAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(UUID projectId);

    @EntityGraph(attributePaths = {"project", "assignee"})
    List<Task> findByProjectIdInAndArchivedAtIsNullOrderByDueAtAscCreatedAtDesc(Collection<UUID> projectIds);

    @EntityGraph(attributePaths = {"project", "assignee"})
    List<Task> findByWorkspaceIdAndProjectIdAndArchivedAtIsNullOrderByDueAtAsc(UUID workspaceId, UUID projectId);

    long countByWorkspaceIdAndArchivedAtIsNull(UUID workspaceId);
    long countByWorkspaceIdAndStatusAndArchivedAtIsNull(UUID workspaceId, TaskStatus status);
    long countByWorkspaceIdAndDueAtBetweenAndArchivedAtIsNull(UUID workspaceId, Instant start, Instant end);
}
