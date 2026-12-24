package com.example.tama.friend.controller;

import com.example.tama.friend.dto.FriendRequestDto;
import com.example.tama.friend.dto.FriendshipResponse;
import com.example.tama.friend.service.FriendService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/friends")
public class FriendController {
    private final FriendService service;

    public FriendController(FriendService service) {
        this.service = service;
    }

    @GetMapping
    public List<FriendshipResponse> list() {
        return service.listForCurrentUser();
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendshipResponse sendRequest(@Valid @RequestBody FriendRequestDto request) {
        return service.sendRequest(request.addresseeId());
    }

    @PostMapping("/requests/{id}/accept")
    public FriendshipResponse accept(@PathVariable UUID id) {
        return service.accept(id);
    }

    @PostMapping("/requests/{id}/decline")
    public FriendshipResponse decline(@PathVariable UUID id) {
        return service.decline(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfriend(@PathVariable UUID id) {
        service.unfriend(id);
    }
}
