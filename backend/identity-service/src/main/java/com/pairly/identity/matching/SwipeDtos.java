package com.pairly.identity.matching;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class SwipeDtos {
    private SwipeDtos() {
    }

    public record CreateRequest(@NotNull UUID targetUserId, @NotNull SwipeDirection direction) {
    }

    public record SwipeResponse(
            UUID swipeId, SwipeDirection direction, UUID friendRequestId, UUID matchId, Instant createdAt) {
    }

    public record MatchResponse(
            UUID matchId,
            UUID otherUserId,
            String otherDisplayName,
            String otherPhotoUrl,
            String status,
            boolean online,
            Instant createdAt) {
    }
}
