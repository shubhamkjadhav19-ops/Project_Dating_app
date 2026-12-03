package com.pairly.identity.profile;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class ProfileDtos {
    private ProfileDtos() {
    }

    public record UpdateRequest(
            @NotBlank @Size(min = 2, max = 40) String displayName,
            @Past LocalDate birthDate,
            @Size(max = 500) String bio,
            @NotBlank @Size(max = 24) String gender,
            @NotBlank @Size(max = 24) String interestedIn) {
    }

    public record ProfileResponse(
            UUID userId,
            String displayName,
            LocalDate birthDate,
            String bio,
            String gender,
            String interestedIn,
            String photoUrl,
            Instant createdAt,
            Instant updatedAt) {
    }
}
