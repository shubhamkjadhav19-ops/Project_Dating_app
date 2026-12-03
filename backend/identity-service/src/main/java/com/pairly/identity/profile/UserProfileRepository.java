package com.pairly.identity.profile;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserProfileRepository extends JpaRepository<UserProfile, UUID> {
    java.util.List<UserProfile> findAllByUserIdNot(UUID userId);
}
