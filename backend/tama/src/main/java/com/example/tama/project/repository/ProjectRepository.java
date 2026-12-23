package com.example.tama.project.repository;

import com.example.tama.entity.Project;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID> {
    @EntityGraph(attributePaths = {"createdBy"})
    List<Project> findByWorkspaceIdAndArchivedAtIsNullOrderByName(UUID workspaceId);
    Optional<Project> findByWorkspaceIdAndNameIgnoreCase(UUID workspaceId, String name);
}
