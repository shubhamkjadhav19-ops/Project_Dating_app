package com.pairly.identity.chat;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "chat_messages", indexes = @Index(
        name = "ix_chat_messages_match_sent", columnList = "match_id, sent_at"))
public class ChatMessage {
    @Id
    private UUID id;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "sender_id", nullable = false)
    private UUID senderId;

    @Column(nullable = false, length = 2000)
    private String body;

    @Column(name = "image_key", length = 100)
    private String imageKey;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "read_at")
    private Instant readAt;

    protected ChatMessage() {
    }

    public ChatMessage(UUID matchId, UUID senderId, String body) {
        this(matchId, senderId, body, null);
    }

    public ChatMessage(UUID matchId, UUID senderId, String body, String imageKey) {
        this.id = UUID.randomUUID();
        this.matchId = matchId;
        this.senderId = senderId;
        this.body = body;
        this.imageKey = imageKey;
        this.sentAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getMatchId() {
        return matchId;
    }

    public UUID getSenderId() {
        return senderId;
    }

    public String getBody() {
        return body;
    }

    public String getImageKey() {
        return imageKey;
    }

    public Instant getSentAt() {
        return sentAt;
    }

    public Instant getReadAt() {
        return readAt;
    }
}
