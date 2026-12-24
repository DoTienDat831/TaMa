package com.example.tama.project.controller;

import com.example.tama.project.dto.AddProjectMemberRequest;
import com.example.tama.project.dto.CreateProjectRequest;
import com.example.tama.project.dto.ProjectMemberResponse;
import com.example.tama.project.dto.ProjectResponse;
import com.example.tama.project.dto.UpdateProjectMemberRoleRequest;
import com.example.tama.project.dto.UpdateProjectRequest;
import com.example.tama.project.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectService service;

    public ProjectController(ProjectService service) { this.service = service; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(@Valid @RequestBody CreateProjectRequest request) { return service.create(request); }

    @GetMapping
    public List<ProjectResponse> findByWorkspace(@RequestParam UUID workspaceId) { return service.findByWorkspace(workspaceId); }

    @GetMapping("/{id}")
    public ProjectResponse findById(@PathVariable UUID id) { return service.findById(id); }

    @PutMapping("/{id}")
    public ProjectResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateProjectRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) { service.delete(id); }

    @GetMapping("/{id}/members")
    public List<ProjectMemberResponse> listMembers(@PathVariable UUID id) {
        return service.listMembers(id);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectMemberResponse addMember(@PathVariable UUID id, @Valid @RequestBody AddProjectMemberRequest request) {
        return service.addMember(id, request.userId(), request.role());
    }

    @PatchMapping("/{id}/members/{userId}/role")
    public ProjectMemberResponse updateMemberRole(
            @PathVariable UUID id,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateProjectMemberRoleRequest request
    ) {
        return service.updateMemberRole(id, userId, request.role());
    }

    @PostMapping("/{id}/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leaveProject(@PathVariable UUID id) {
        service.leaveProject(id);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable UUID id, @PathVariable UUID userId) {
        service.removeMember(id, userId);
    }

    @GetMapping("/invites")
    public List<ProjectMemberResponse> listMyPendingInvites() {
        return service.listMyPendingInvites();
    }

    @PostMapping("/invites/{inviteId}/accept")
    public ProjectMemberResponse acceptInvite(@PathVariable UUID inviteId) {
        return service.acceptInvite(inviteId);
    }

    @PostMapping("/invites/{inviteId}/decline")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void declineInvite(@PathVariable UUID inviteId) {
        service.declineInvite(inviteId);
    }
}
