package com.pairly.identity.auth;

import com.pairly.identity.user.UserAccount;
import com.pairly.identity.user.UserAccountRepository;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final AuthService authService;
    private final UserAccountRepository users;
    private final RefreshTokenService refreshTokens;
    private final long refreshTtlSeconds;
    private final boolean refreshCookieSecure;
    private final String refreshCookieSameSite;

    public AuthController(
            AuthService authService,
            UserAccountRepository users,
            RefreshTokenService refreshTokens,
            @Value("${security.jwt.refresh-ttl-seconds:2592000}") long refreshTtlSeconds,
            @Value("${app.auth.refresh-cookie-secure:true}") boolean refreshCookieSecure,
            @Value("${app.auth.refresh-cookie-same-site:Lax}") String refreshCookieSameSite) {
        this.authService = authService;
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.refreshTtlSeconds = refreshTtlSeconds;
        this.refreshCookieSecure = refreshCookieSecure;
        this.refreshCookieSameSite = refreshCookieSameSite;
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthDtos.TokenResponse register(
            @Valid @RequestBody AuthDtos.RegisterRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse response) {
        AuthDtos.TokenResponse tokenResponse = authService.register(request);
        addRefreshCookie(servletRequest, response, refreshTokens.issue(tokenResponse.user().id()));
        return tokenResponse;
    }

    @PostMapping("/auth/login")
    public AuthDtos.TokenResponse login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse response) {
        AuthDtos.TokenResponse tokenResponse = authService.login(request);
        addRefreshCookie(servletRequest, response, refreshTokens.issue(tokenResponse.user().id()));
        return tokenResponse;
    }

    @PostMapping("/auth/refresh")
    public AuthDtos.TokenResponse refresh(
            @CookieValue(name = "pairly_refresh", required = false) String refreshToken,
            HttpServletRequest servletRequest,
            HttpServletResponse response) {
        RefreshTokenService.Rotation rotation = refreshTokens.rotate(refreshToken);
        AuthDtos.TokenResponse tokenResponse = authService.refresh(rotation.userId());
        addRefreshCookie(servletRequest, response, rotation.refreshToken());
        return tokenResponse;
    }

    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(
            @CookieValue(name = "pairly_refresh", required = false) String refreshToken,
            HttpServletRequest servletRequest,
            HttpServletResponse response) {
        refreshTokens.revoke(refreshToken);
        ResponseCookie expiredCookie = ResponseCookie.from("pairly_refresh", "")
                .httpOnly(true)
                .secure(refreshCookieSecure && servletRequest.isSecure())
                .sameSite(refreshCookieSameSite)
                .path("/api/v1/auth")
                .maxAge(Duration.ZERO)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, expiredCookie.toString());
    }

    @GetMapping("/users/me")
    public AuthDtos.UserResponse currentUser(@AuthenticationPrincipal UUID userId) {
        UserAccount user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists"));
        return new AuthDtos.UserResponse(user.getId(), user.getEmail(), user.getStatus(), user.getCreatedAt());
    }

    private void addRefreshCookie(
            HttpServletRequest servletRequest, HttpServletResponse response, String refreshToken) {
        ResponseCookie cookie = ResponseCookie.from("pairly_refresh", refreshToken)
                .httpOnly(true)
                .secure(refreshCookieSecure && servletRequest.isSecure())
                .sameSite(refreshCookieSameSite)
                .path("/api/v1/auth")
                .maxAge(Duration.ofSeconds(refreshTtlSeconds))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
