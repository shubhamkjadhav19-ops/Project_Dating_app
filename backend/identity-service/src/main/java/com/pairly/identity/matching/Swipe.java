package com.pairly.identity.matching;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "swipes", uniqueConstraints = @UniqueConstraint(
        name = "uq_swipes_actor_target", columnNames = {"actor_id", "target_id"}))
public class Swipe {
    @Id
    private UUID id;

    @Column(name = "actor_id", nullable = false)
    private UUID actorId;

    @Column(name = "target_id", nullable = false)
    private UUID targetId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private SwipeDirection direction;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Swipe() {
    }

    public Swipe(UUID actorId, UUID targetId, SwipeDirection direction) {
        this.id = UUID.randomUUID();
        this.actorId = actorId;
        this.targetId = targetId;
        this.direction = direction;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getActorId() {
        return actorId;
    }

    public UUID getTargetId() {
        return targetId;
    }

    public SwipeDirection getDirection() {
        return direction;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
