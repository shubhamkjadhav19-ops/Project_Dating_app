package com.pairly.identity.matching;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwipeRepository extends JpaRepository<Swipe, UUID> {
    Optional<Swipe> findByActorIdAndTargetId(UUID actorId, UUID targetId);
    boolean existsByActorIdAndTargetIdAndDirection(UUID actorId, UUID targetId, SwipeDirection direction);
    boolean existsByActorIdAndTargetId(UUID actorId, UUID targetId);
}
