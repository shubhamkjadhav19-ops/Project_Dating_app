package com.pairly.identity.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "user_profiles")
public class UserProfile {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "display_name", nullable = false, length = 40)
    private String displayName;

    @Column(name = "birth_date", nullable = false)
    private LocalDate birthDate;

    @Column(length = 500)
    private String bio;

    @Column(nullable = false, length = 24)
    private String gender;

    @Column(name = "interested_in", nullable = false, length = 24)
    private String interestedIn;

    @Column(name = "photo_key", length = 100)
    private String photoKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserProfile() {
    }

    public UserProfile(UUID userId, String displayName, LocalDate birthDate, String bio, String gender, String interestedIn) {
        this.userId = userId;
        this.createdAt = Instant.now();
        update(displayName, birthDate, bio, gender, interestedIn);
    }

    public void update(String displayName, LocalDate birthDate, String bio, String gender, String interestedIn) {
        this.displayName = displayName.trim();
        this.birthDate = birthDate;
        this.bio = bio == null ? null : bio.trim();
        this.gender = gender;
        this.interestedIn = interestedIn;
        this.updatedAt = Instant.now();
    }

    public UUID getUserId() {
        return userId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public LocalDate getBirthDate() {
        return birthDate;
    }

    public String getBio() {
        return bio;
    }

    public String getGender() {
        return gender;
    }

    public String getInterestedIn() {
        return interestedIn;
    }

    public String getPhotoKey() {
        return photoKey;
    }

    public void updatePhoto(String photoKey) {
        this.photoKey = photoKey;
        this.updatedAt = Instant.now();
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
