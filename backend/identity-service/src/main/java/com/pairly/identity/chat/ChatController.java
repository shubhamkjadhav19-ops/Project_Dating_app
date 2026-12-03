package com.pairly.identity.chat;

import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/matches/{matchId}/messages")
public class ChatController {
    private final ChatService chatService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatController(ChatService chatService, SimpMessagingTemplate messagingTemplate) {
        this.chatService = chatService;
        this.messagingTemplate = messagingTemplate;
    }

    @GetMapping
    public List<ChatDtos.MessageResponse> history(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID matchId,
            @RequestParam(required = false) Instant before,
            @RequestParam(defaultValue = "50") int limit) {
        return chatService.history(userId, matchId, before, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatDtos.MessageResponse send(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID matchId,
            @Valid @RequestBody ChatDtos.SendRequest request) {
        ChatDtos.MessageResponse saved = chatService.send(userId, matchId, request);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId, saved);
        return saved;
    }

    @PostMapping(value = "/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatDtos.MessageResponse sendImage(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID matchId,
            @RequestPart("image") MultipartFile image) {
        ChatDtos.MessageResponse saved = chatService.sendImage(userId, matchId, image);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId, saved);
        return saved;
    }

    @GetMapping("/{messageId}/image")
    public ResponseEntity<byte[]> image(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID matchId,
            @PathVariable UUID messageId) {
        ChatService.ImageContent image = chatService.image(userId, matchId, messageId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(image.mediaType())
                .body(image.content());
    }

    @PostMapping("/read")
    public ChatDtos.ReadReceiptResponse markRead(
            @AuthenticationPrincipal UUID userId, @PathVariable UUID matchId) {
        ChatDtos.ReadReceiptResponse receipt = chatService.markRead(userId, matchId);
        if (receipt.updatedCount() > 0) {
            messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/receipts", receipt);
        }
        return receipt;
    }
}
