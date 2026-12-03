package com.pairly.identity.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RefreshTokenService {
    private final RefreshTokenRepository refreshTokens;
    private final long ttlSeconds;
    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenService(
            RefreshTokenRepository refreshTokens,
            @Value("${security.jwt.refresh-ttl-seconds:2592000}") long ttlSeconds) {
        if (ttlSeconds <= 0) {
            throw new IllegalArgumentException("security.jwt.refresh-ttl-seconds must be positive");
        }
        this.refreshTokens = refreshTokens;
        this.ttlSeconds = ttlSeconds;
    }

    @Transactional
    public String issue(UUID userId) {
        String rawToken = generateToken();
        Instant now = Instant.now();
        refreshTokens.save(new RefreshToken(userId, hash(rawToken), now.plusSeconds(ttlSeconds), now));
        return rawToken;
    }

    @Transactional
    public Rotation rotate(String rawToken) {
        Instant now = Instant.now();
        RefreshToken current = findValid(rawToken, now);
        current.revoke(now);
        String nextToken = generateToken();
        refreshTokens.save(new RefreshToken(
                current.getUserId(), hash(nextToken), now.plusSeconds(ttlSeconds), now));
        return new Rotation(current.getUserId(), nextToken);
    }

    @Transactional
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        refreshTokens.findByTokenHashForUpdate(hash(rawToken))
                .filter(token -> token.getRevokedAt() == null)
                .ifPresent(token -> token.revoke(Instant.now()));
    }

    private RefreshToken findValid(String rawToken, Instant now) {
        if (rawToken == null || rawToken.isBlank()) {
            throw invalidToken();
        }
        RefreshToken token = refreshTokens.findByTokenHashForUpdate(hash(rawToken))
                .orElseThrow(RefreshTokenService::invalidToken);
        if (token.getRevokedAt() != null || !token.getExpiresAt().isAfter(now)) {
            throw invalidToken();
        }
        return token;
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private static ResponseStatusException invalidToken() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh session is invalid or expired");
    }

    public record Rotation(UUID userId, String refreshToken) {
    }
}
