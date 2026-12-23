package com.example.tama.user.controller;

import com.example.tama.user.dto.CreateUserRequest;
import com.example.tama.user.dto.UpdateProfileRequest;
import com.example.tama.user.dto.UserResponse;
import com.example.tama.user.dto.UserSummaryResponse;
import com.example.tama.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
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
@RequestMapping("/api/users")
public class UserController {
    private final UserService service;

    public UserController(UserService service) { this.service = service; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody CreateUserRequest request) { return service.create(request); }

    @GetMapping("/search")
    public List<UserSummaryResponse> search(@RequestParam(name = "q", defaultValue = "") String query) {
        return service.search(query);
    }

    @PutMapping("/me/profile")
    public UserResponse updateMyProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return service.updateMyProfile(request);
    }

    @GetMapping("/{id}")
    public UserResponse findById(@PathVariable UUID id) { return service.findById(id); }
}
