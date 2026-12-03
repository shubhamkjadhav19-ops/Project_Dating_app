package com.pairly.identity.chat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {
    java.util.Optional<ChatMessage> findByIdAndMatchId(UUID id, UUID matchId);

    List<ChatMessage> findByMatchIdOrderBySentAtDesc(UUID matchId, Pageable pageable);

    List<ChatMessage> findByMatchIdAndSentAtBeforeOrderBySentAtDesc(
            UUID matchId, Instant before, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ChatMessage m set m.readAt = :readAt "
            + "where m.matchId = :matchId and m.senderId <> :readerId and m.readAt is null")
    int markUnreadAsRead(
            @Param("matchId") UUID matchId, @Param("readerId") UUID readerId, @Param("readAt") Instant readAt);
}
