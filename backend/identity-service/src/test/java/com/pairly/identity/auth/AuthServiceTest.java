package com.pairly.identity.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.pairly.identity.user.UserAccount;
import com.pairly.identity.user.UserAccountRepository;
import java.lang.reflect.Proxy;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

class AuthServiceTest {
    private final Map<String, UserAccount> accountsByEmail = new HashMap<>();
    private AuthService service;
    private TokenService tokens;

    @BeforeEach
    void setUp() {
        accountsByEmail.clear();
        UserAccountRepository users = (UserAccountRepository) Proxy.newProxyInstance(
                UserAccountRepository.class.getClassLoader(),
                new Class<?>[] {UserAccountRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "existsByEmail" -> accountsByEmail.containsKey(args[0]);
                    case "findByEmail" -> Optional.ofNullable(accountsByEmail.get(args[0]));
                    case "save", "saveAndFlush" -> {
                        UserAccount user = (UserAccount) args[0];
                        accountsByEmail.put(user.getEmail(), user);
                        yield user;
                    }
                    default -> throw new UnsupportedOperationException(method.getName());
                });
        PasswordEncoder encoder = new PasswordEncoder() {
            @Override
            public String encode(CharSequence rawPassword) {
                return "encoded:" + rawPassword;
            }

            @Override
            public boolean matches(CharSequence rawPassword, String encodedPassword) {
                return encodedPassword.equals(encode(rawPassword));
            }
        };
        tokens = new TokenService("VGhpc0lzQU5vdFJlYWxTZWNyZXRLZXlGb3JUZXN0aW5nISE=", "pairly-test", 900);
        service = new AuthService(users, encoder, tokens);
    }

    @Test
    void registrationNormalizesEmailHashesPasswordAndIssuesToken() {
        AuthDtos.TokenResponse response = service.register(
                new AuthDtos.RegisterRequest(" Person@Example.com ", "a-secure-password"));

        assertEquals("person@example.com", response.user().email());
        assertEquals("Bearer", response.tokenType());
        assertEquals(response.user().id(), tokens.parseSubject(response.accessToken()));
        assertNotNull(response.expiresAt());
        assertEquals("encoded:a-secure-password", accountsByEmail.get("person@example.com").getPasswordHash());
    }

    @Test
    void loginUsesSameGenericErrorForUnknownEmailAndWrongPassword() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.login(new AuthDtos.LoginRequest("person@example.com", "wrong-password")));

        assertEquals("Invalid email or password", exception.getReason());
    }

    @Test
    void registrationRejectsPasswordsBeyondBcryptByteLimit() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.register(new AuthDtos.RegisterRequest(
                        "person@example.com", "é".repeat(37))));

        assertEquals("Password must not exceed 72 UTF-8 bytes", exception.getReason());
    }
}
