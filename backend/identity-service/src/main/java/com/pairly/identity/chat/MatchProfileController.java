package com.pairly.identity.chat;

import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/matches/{matchId}/profile")
public class MatchProfileController {
    private final ChatService chatService;

    public MatchProfileController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping
    public ChatDtos.MatchedProfileResponse profile(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID matchId) {
        return chatService.matchedProfile(userId, matchId);
    }

    @GetMapping("/photo")
    public ResponseEntity<byte[]> photo(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID matchId) {
        ChatService.ImageContent photo = chatService.matchedProfilePhoto(userId, matchId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(photo.mediaType())
                .body(photo.content());
    }
}
