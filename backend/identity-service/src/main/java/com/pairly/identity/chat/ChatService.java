package com.pairly.identity.chat;

import com.pairly.identity.matching.MatchRecord;
import com.pairly.identity.matching.MatchRepository;
import com.pairly.identity.profile.ImageStorageService;
import com.pairly.identity.profile.UserProfile;
import com.pairly.identity.profile.UserProfileRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ChatService {
    private static final Logger LOGGER = LoggerFactory.getLogger(ChatService.class);

    private final ChatMessageRepository messages;
    private final MatchRepository matches;
    private final UserProfileRepository profiles;
    private final ImageStorageService images;

    public ChatService(
            ChatMessageRepository messages,
            MatchRepository matches,
            UserProfileRepository profiles,
            ImageStorageService images) {
        this.messages = messages;
        this.matches = matches;
        this.profiles = profiles;
        this.images = images;
    }

    @Transactional(readOnly = true)
    public List<ChatDtos.MessageResponse> history(UUID userId, UUID matchId, Instant before, int limit) {
        assertCanAccess(userId, matchId);
        int boundedLimit = Math.max(1, Math.min(limit, 100));
        List<ChatMessage> page = before == null
                ? messages.findByMatchIdOrderBySentAtDesc(matchId, PageRequest.of(0, boundedLimit))
                : messages.findByMatchIdAndSentAtBeforeOrderBySentAtDesc(
                        matchId, before, PageRequest.of(0, boundedLimit));
        List<ChatDtos.MessageResponse> result = new ArrayList<>(page.stream().map(ChatService::toResponse).toList());
        java.util.Collections.reverse(result);
        return result;
    }

    @Transactional
    public ChatDtos.MessageResponse send(UUID userId, UUID matchId, ChatDtos.SendRequest request) {
        assertCanAccess(userId, matchId);
        ChatMessage message = messages.save(new ChatMessage(matchId, userId, request.body().trim()));
        return toResponse(message);
    }

    @Transactional
    public ChatDtos.MessageResponse sendImage(UUID userId, UUID matchId, MultipartFile upload) {
        assertCanAccess(userId, matchId);
        ImageStorageService.StoredImage stored = images.store(userId, upload);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != TransactionSynchronization.STATUS_COMMITTED) {
                    deleteImage(stored.key());
                }
            }
        });
        return toResponse(messages.save(new ChatMessage(matchId, userId, "", stored.key())));
    }

    @Transactional(readOnly = true)
    public ImageContent image(UUID userId, UUID matchId, UUID messageId) {
        assertCanAccess(userId, matchId);
        ChatMessage message = messages.findByIdAndMatchId(messageId, matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image message not found"));
        String key = message.getImageKey();
        if (key == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image message not found");
        }
        return new ImageContent(images.read(key), images.mediaType(key));
    }

    @Transactional(readOnly = true)
    public ChatDtos.MatchedProfileResponse matchedProfile(UUID userId, UUID matchId) {
        MatchRecord match = requireActiveMatch(userId, matchId);
        UUID otherUserId = match.getUserLowId().equals(userId) ? match.getUserHighId() : match.getUserLowId();
        UserProfile profile = profiles.findById(otherUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
        String photoUrl = profile.getPhotoKey() == null
                ? null
                : "/api/v1/matches/" + matchId + "/profile/photo";
        return new ChatDtos.MatchedProfileResponse(
                profile.getDisplayName(),
                profile.getBirthDate(),
                profile.getBio(),
                profile.getGender(),
                profile.getInterestedIn(),
                photoUrl);
    }

    @Transactional(readOnly = true)
    public ImageContent matchedProfilePhoto(UUID userId, UUID matchId) {
        MatchRecord match = requireActiveMatch(userId, matchId);
        UUID otherUserId = match.getUserLowId().equals(userId) ? match.getUserHighId() : match.getUserLowId();
        UserProfile profile = profiles.findById(otherUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
        String key = profile.getPhotoKey();
        if (key == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile photo not found");
        }
        return new ImageContent(images.read(key), images.mediaType(key));
    }

    @Transactional
    public ChatDtos.ReadReceiptResponse markRead(UUID userId, UUID matchId) {
        assertCanAccess(userId, matchId);
        Instant readAt = Instant.now();
        int updatedCount = messages.markUnreadAsRead(matchId, userId, readAt);
        return new ChatDtos.ReadReceiptResponse(matchId, userId, readAt, updatedCount);
    }

    @Transactional(readOnly = true)
    public void assertCanAccess(UUID userId, UUID matchId) {
        requireActiveMatch(userId, matchId);
    }

    private MatchRecord requireActiveMatch(UUID userId, UUID matchId) {
        MatchRecord match = matches.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!"ACTIVE".equals(match.getStatus())
                || (!match.getUserLowId().equals(userId) && !match.getUserHighId().equals(userId))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only active match participants can access chat");
        }
        return match;
    }

    private static ChatDtos.MessageResponse toResponse(ChatMessage message) {
        return new ChatDtos.MessageResponse(
                message.getId(),
                message.getMatchId(),
                message.getSenderId(),
                message.getBody(),
                message.getImageKey() == null
                        ? null
                        : "/api/v1/matches/" + message.getMatchId() + "/messages/"
                                + message.getId() + "/image",
                message.getSentAt(),
                message.getReadAt());
    }

    private void deleteImage(String key) {
        try {
            images.delete(key);
        } catch (IllegalStateException exception) {
            LOGGER.warn("Could not clean up an uncommitted chat image", exception);
        }
    }

    public record ImageContent(byte[] content, MediaType mediaType) {
    }
}
