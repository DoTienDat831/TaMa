package com.example.tama.document.repository;

import com.example.tama.entity.ProjectPost;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectPostRepository extends JpaRepository<ProjectPost, UUID> {
    @EntityGraph(attributePaths = {"author"})
    List<ProjectPost> findByProjectIdOrderByCreatedAtDesc(UUID projectId);

    @EntityGraph(attributePaths = {"project", "author"})
    Optional<ProjectPost> findByIdAndProjectId(UUID id, UUID projectId);
}
