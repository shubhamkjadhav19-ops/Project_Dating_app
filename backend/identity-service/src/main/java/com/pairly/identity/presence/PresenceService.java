package com.pairly.identity.presence;

import java.security.Principal;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Service
public class PresenceService {
    private final ConcurrentHashMap<UUID, Integer> sessionsByUser = new ConcurrentHashMap<>();
    private final SimpMessagingTemplate messagingTemplate;

    public PresenceService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    @EventListener
    public void handleConnect(SessionConnectedEvent event) {
        UUID userId = userIdFrom(event.getUser());
        if (userId == null) {
            return;
        }

        sessionsByUser.compute(userId, (ignored, sessions) -> {
            if (sessions == null) {
                messagingTemplate.convertAndSend("/topic/presence", new PresenceUpdate(userId, true));
                return 1;
            }
            return sessions + 1;
        });
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        UUID userId = userIdFrom(event.getUser());
        if (userId == null) {
            return;
        }

        sessionsByUser.computeIfPresent(userId, (ignored, sessions) -> {
            int remaining = sessions - 1;
            if (remaining <= 0) {
                messagingTemplate.convertAndSend("/topic/presence", new PresenceUpdate(userId, false));
                return null;
            }
            return remaining;
        });
    }

    public boolean isOnline(UUID userId) {
        return sessionsByUser.containsKey(userId);
    }

    private UUID userIdFrom(Principal principal) {
        if (principal instanceof org.springframework.security.core.Authentication authentication
                && authentication.getPrincipal() instanceof UUID userId) {
            return userId;
        }
        return null;
    }
}
