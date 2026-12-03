package com.pairly.identity.config;

import com.pairly.identity.auth.TokenService;
import com.pairly.identity.chat.ChatService;
import com.pairly.identity.user.UserAccountRepository;
import io.jsonwebtoken.JwtException;
import java.util.Arrays;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Component
@EnableWebSocketMessageBroker
public class WebSocketConfiguration implements WebSocketMessageBrokerConfigurer {
    private final TokenService tokens;
    private final UserAccountRepository users;
    private final ChatService chatService;
    private final String[] allowedOrigins;

    public WebSocketConfiguration(
            TokenService tokens,
            UserAccountRepository users,
            ChatService chatService,
            @Value("${app.websocket.allowed-origins:http://localhost:4200}") String allowedOrigins) {
        this.tokens = tokens;
        this.users = users;
        this.chatService = chatService;
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(allowedOrigins);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null) {
                    return message;
                }

                if (StompCommand.CONNECT.equals(accessor.getCommand())) {
                    authenticate(accessor);
                } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
                    authorizeSubscription(accessor);
                }
                return message;
            }
        });
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new AccessDeniedException("Bearer token required");
        }

        try {
            UUID userId = tokens.parseSubject(header.substring(7));
            if (!users.existsById(userId)) {
                throw new AccessDeniedException("Account not found");
            }
            accessor.setUser(new UsernamePasswordAuthenticationToken(
                    userId, null, AuthorityUtils.createAuthorityList("ROLE_USER")));
        } catch (JwtException | IllegalArgumentException exception) {
            throw new AccessDeniedException("Invalid bearer token", exception);
        }
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (!(accessor.getUser() instanceof Authentication authentication)
                || !(authentication.getPrincipal() instanceof UUID userId)) {
            throw new AccessDeniedException("Authenticated user required");
        }
        if ("/topic/presence".equals(destination)) {
            return;
        }
        if (destination == null || !destination.startsWith("/topic/matches/")) {
            throw new AccessDeniedException("Subscription destination is not allowed");
        }

        String subscription = destination.substring("/topic/matches/".length());
        String[] segments = subscription.split("/", -1);
        if (segments.length > 2
                || (segments.length == 2 && !"receipts".equals(segments[1]))
                || segments[0].isBlank()) {
            throw new AccessDeniedException("Subscription destination is not allowed");
        }
        try {
            chatService.assertCanAccess(userId, UUID.fromString(segments[0]));
        } catch (IllegalArgumentException | org.springframework.web.server.ResponseStatusException exception) {
            throw new AccessDeniedException("Not allowed to subscribe to this match", exception);
        }
    }
}
