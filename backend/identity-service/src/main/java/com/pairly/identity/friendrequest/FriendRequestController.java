package com.pairly.identity.friendrequest;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class FriendRequestController {
    private final FriendRequestService friendRequests;

    public FriendRequestController(FriendRequestService friendRequests) {
        this.friendRequests = friendRequests;
    }

    @GetMapping("/people")
    public List<FriendRequestDtos.PersonResponse> suggestions(
            @AuthenticationPrincipal UUID userId, @RequestParam(defaultValue = "20") int limit) {
        return friendRequests.suggestions(userId, limit);
    }

    @PostMapping("/friend-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendRequestDtos.RequestResponse create(
            @AuthenticationPrincipal UUID userId, @Valid @RequestBody FriendRequestDtos.CreateRequest request) {
        return friendRequests.create(userId, request.recipientUserId());
    }

    @GetMapping("/friend-requests/incoming")
    public List<FriendRequestDtos.IncomingResponse> incoming(@AuthenticationPrincipal UUID userId) {
        return friendRequests.incoming(userId);
    }

    @GetMapping("/friend-requests/outgoing")
    public List<FriendRequestDtos.RequestResponse> outgoing(@AuthenticationPrincipal UUID userId) {
        return friendRequests.outgoing(userId);
    }

    @PostMapping("/friend-requests/{requestId}/accept")
    public FriendRequestDtos.DecisionResponse accept(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID requestId) {
        return friendRequests.accept(userId, requestId);
    }

    @PostMapping("/friend-requests/{requestId}/reject")
    public FriendRequestDtos.DecisionResponse reject(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID requestId) {
        return friendRequests.reject(userId, requestId);
    }
}
