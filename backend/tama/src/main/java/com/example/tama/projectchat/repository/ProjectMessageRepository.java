package com.example.tama.projectchat.repository;

import com.example.tama.entity.ProjectMessage;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectMessageRepository extends JpaRepository<ProjectMessage, UUID> {
    @EntityGraph(attributePaths = {"sender"})
    List<ProjectMessage> findByProjectIdOrderByCreatedAtAsc(UUID projectId);

    Optional<ProjectMessage> findTopByProjectIdOrderByCreatedAtDesc(UUID projectId);
}
