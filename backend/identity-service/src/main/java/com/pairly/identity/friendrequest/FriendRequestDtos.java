package com.pairly.identity.friendrequest;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class FriendRequestDtos {
    private FriendRequestDtos() {
    }

    public record CreateRequest(@NotNull UUID recipientUserId) {
    }

    public record RequestResponse(
            UUID requestId, UUID requesterId, UUID recipientId, String status, Instant createdAt) {
    }

    public record IncomingResponse(
            UUID requestId,
            UUID requesterId,
            String requesterDisplayName,
            boolean requesterOnline,
            String status,
            Instant createdAt) {
    }

    public record DecisionResponse(UUID requestId, String status, UUID matchId) {
    }

    public record PersonResponse(
            UUID userId, String displayName, String gender, String bio, boolean online) {
    }
}
