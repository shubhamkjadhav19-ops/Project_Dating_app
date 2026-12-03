package com.pairly.identity.friendrequest;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FriendRequestRepository extends JpaRepository<FriendRequest, UUID> {
    Optional<FriendRequest> findByRequesterIdAndRecipientIdAndStatus(
            UUID requesterId, UUID recipientId, FriendRequestStatus status);

    List<FriendRequest> findByRecipientIdAndStatusOrderByCreatedAtDesc(
            UUID recipientId, FriendRequestStatus status);

    List<FriendRequest> findByRequesterIdAndStatusOrderByCreatedAtDesc(
            UUID requesterId, FriendRequestStatus status);

    boolean existsByRequesterIdAndRecipientIdAndStatusIn(
            UUID requesterId, UUID recipientId, List<FriendRequestStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select request from FriendRequest request where request.id = :id")
    Optional<FriendRequest> findByIdForUpdate(@Param("id") UUID id);
}
