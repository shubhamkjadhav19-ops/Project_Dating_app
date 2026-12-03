package com.pairly.identity.auth;

import com.pairly.identity.user.UserAccount;
import com.pairly.identity.user.UserAccountRepository;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private final UserAccountRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;

    public AuthService(UserAccountRepository users, PasswordEncoder passwordEncoder, TokenService tokens) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
    }

    @Transactional
    public AuthDtos.TokenResponse register(AuthDtos.RegisterRequest request) {
        if (passwordLengthInBytes(request.password()) > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must not exceed 72 UTF-8 bytes");
        }
        String email = normalizeEmail(request.email());
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        UserAccount user;
        try {
            user = users.saveAndFlush(new UserAccount(email, passwordEncoder.encode(request.password())));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        return response(user);
    }

    @Transactional(readOnly = true)
    public AuthDtos.TokenResponse login(AuthDtos.LoginRequest request) {
        if (passwordLengthInBytes(request.password()) > 72) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        String email = normalizeEmail(request.email());
        UserAccount user = users.findByEmail(email)
                .filter(account -> passwordEncoder.matches(request.password(), account.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));
        return response(user);
    }

    @Transactional(readOnly = true)
    public AuthDtos.TokenResponse refresh(UUID userId) {
        UserAccount user = users.findById(userId)
                .filter(account -> "ACTIVE".equals(account.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is unavailable"));
        return response(user);
    }

    private AuthDtos.TokenResponse response(UserAccount user) {
        TokenService.IssuedToken token = tokens.issue(user.getId(), user.getEmail());
        return new AuthDtos.TokenResponse(token.value(), "Bearer", token.expiresAt(),
                new AuthDtos.UserResponse(user.getId(), user.getEmail(), user.getStatus(), user.getCreatedAt()));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private int passwordLengthInBytes(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length;
    }
}
