package com.pairly.identity.matching;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MatchRepository extends JpaRepository<MatchRecord, UUID> {
    Optional<MatchRecord> findByUserLowIdAndUserHighId(UUID userLowId, UUID userHighId);
    Optional<MatchRecord> findByUserLowIdAndUserHighIdAndStatus(UUID userLowId, UUID userHighId, String status);
    boolean existsByUserLowIdAndUserHighIdAndStatus(UUID userLowId, UUID userHighId, String status);

    @Query("select m from MatchRecord m where (m.userLowId = :userId or m.userHighId = :userId) "
            + "and m.status = 'ACTIVE' order by m.createdAt desc")
    List<MatchRecord> findActiveMatchesForUser(@Param("userId") UUID userId, Pageable pageable);
}
