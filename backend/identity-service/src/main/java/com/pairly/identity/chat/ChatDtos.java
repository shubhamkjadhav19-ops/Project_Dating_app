package com.pairly.identity.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class ChatDtos {
    private ChatDtos() {
    }

    public record SendRequest(@NotBlank @Size(max = 2000) String body) {
    }

    public record MessageResponse(
            UUID id, UUID matchId, UUID senderId, String body, String imageUrl, Instant sentAt, Instant readAt) {
    }

    public record MatchedProfileResponse(
            String displayName,
            java.time.LocalDate birthDate,
            String bio,
            String gender,
            String interestedIn,
            String photoUrl) {
    }

    public record ReadReceiptResponse(UUID matchId, UUID readerId, Instant readAt, int updatedCount) {
    }
}
