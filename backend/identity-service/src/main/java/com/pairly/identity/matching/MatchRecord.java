package com.pairly.identity.matching;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "matches", uniqueConstraints = @UniqueConstraint(
        name = "uq_matches_pair", columnNames = {"user_low_id", "user_high_id"}))
public class MatchRecord {
    @Id
    private UUID id;

    @Column(name = "user_low_id", nullable = false)
    private UUID userLowId;

    @Column(name = "user_high_id", nullable = false)
    private UUID userHighId;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected MatchRecord() {
    }

    public MatchRecord(UUID firstUserId, UUID secondUserId) {
        this.id = UUID.randomUUID();
        this.userLowId = firstUserId.compareTo(secondUserId) < 0 ? firstUserId : secondUserId;
        this.userHighId = firstUserId.compareTo(secondUserId) < 0 ? secondUserId : firstUserId;
        this.status = "ACTIVE";
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserLowId() {
        return userLowId;
    }

    public UUID getUserHighId() {
        return userHighId;
    }

    public String getStatus() {
        return status;
    }

    public void block() {
        this.status = "BLOCKED";
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
