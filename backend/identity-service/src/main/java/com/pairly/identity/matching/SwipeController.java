package com.pairly.identity.matching;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class SwipeController {
    private final SwipeService swipeService;

    public SwipeController(SwipeService swipeService) {
        this.swipeService = swipeService;
    }

    @PostMapping("/swipes")
    @ResponseStatus(HttpStatus.CREATED)
    public SwipeDtos.SwipeResponse swipe(
            @AuthenticationPrincipal UUID userId, @Valid @RequestBody SwipeDtos.CreateRequest request) {
        return swipeService.swipe(userId, request);
    }

    @GetMapping("/matches")
    public List<SwipeDtos.MatchResponse> matches(
            @AuthenticationPrincipal UUID userId, @RequestParam(defaultValue = "20") int limit) {
        return swipeService.listMatches(userId, limit);
    }
}
