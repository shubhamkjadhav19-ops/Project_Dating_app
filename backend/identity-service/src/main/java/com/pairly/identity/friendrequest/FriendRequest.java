package com.pairly.identity.friendrequest;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "friend_requests", indexes = @Index(
        name = "ix_friend_requests_recipient_status", columnList = "recipient_id, status, created_at"))
public class FriendRequest {
    @Id
    private UUID id;

    @Column(name = "requester_id", nullable = false)
    private UUID requesterId;

    @Column(name = "recipient_id", nullable = false)
    private UUID recipientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FriendRequestStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected FriendRequest() {
    }

    public FriendRequest(UUID requesterId, UUID recipientId) {
        this.id = UUID.randomUUID();
        this.requesterId = requesterId;
        this.recipientId = recipientId;
        this.status = FriendRequestStatus.PENDING;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public void accept() {
        status = FriendRequestStatus.ACCEPTED;
        updatedAt = Instant.now();
    }

    public void reject() {
        status = FriendRequestStatus.REJECTED;
        updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getRequesterId() {
        return requesterId;
    }

    public UUID getRecipientId() {
        return recipientId;
    }

    public FriendRequestStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
