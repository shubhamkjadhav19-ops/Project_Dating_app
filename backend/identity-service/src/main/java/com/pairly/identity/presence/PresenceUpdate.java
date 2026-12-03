package com.pairly.identity.presence;

import java.util.UUID;

public record PresenceUpdate(UUID userId, boolean online) {
}
