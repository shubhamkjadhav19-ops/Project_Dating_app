package com.pairly.identity.matching;

import com.pairly.identity.user.UserAccountRepository;
import com.pairly.identity.profile.UserProfile;
import com.pairly.identity.profile.UserProfileRepository;
import com.pairly.identity.friendrequest.FriendRequestService;
import com.pairly.identity.presence.PresenceService;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SwipeService {
    private final SwipeRepository swipes;
    private final MatchRepository matches;
    private final UserAccountRepository users;
    private final UserProfileRepository profiles;
    private final FriendRequestService friendRequests;
    private final PresenceService presence;

    public SwipeService(
            SwipeRepository swipes,
            MatchRepository matches,
            UserAccountRepository users,
            UserProfileRepository profiles,
            FriendRequestService friendRequests,
            PresenceService presence) {
        this.swipes = swipes;
        this.matches = matches;
        this.users = users;
        this.profiles = profiles;
        this.friendRequests = friendRequests;
        this.presence = presence;
    }

    @Transactional
    public SwipeDtos.SwipeResponse swipe(UUID actorId, SwipeDtos.CreateRequest request) {
        UUID targetId = request.targetUserId();
        if (actorId.equals(targetId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot swipe on your own account");
        }

        List<UUID> lockOrder = List.of(actorId, targetId).stream().sorted(Comparator.naturalOrder()).toList();
        if (users.lockAccounts(lockOrder).size() != 2) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Target account not found");
        }

        var existing = swipes.findByActorIdAndTargetId(actorId, targetId);
        if (existing.isPresent()) {
            Swipe priorSwipe = existing.get();
            if (priorSwipe.getDirection() != request.direction()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A swipe has already been recorded");
            }
            MatchRecord existingMatch = findMatch(actorId, targetId);
            UUID friendRequestId = request.direction() == SwipeDirection.LIKE && existingMatch == null
                    ? friendRequests.create(actorId, targetId).requestId()
                    : null;
            return response(priorSwipe, friendRequestId, existingMatch);
        }

        Swipe saved = swipes.save(new Swipe(actorId, targetId, request.direction()));
        UUID friendRequestId = request.direction() == SwipeDirection.LIKE
                ? friendRequests.create(actorId, targetId).requestId()
                : null;
        return response(saved, friendRequestId, findMatch(actorId, targetId));
    }

    @Transactional(readOnly = true)
    public List<SwipeDtos.MatchResponse> listMatches(UUID userId, int limit) {
        int boundedLimit = Math.max(1, Math.min(limit, 50));
        return matches.findActiveMatchesForUser(userId, PageRequest.of(0, boundedLimit))
                .stream()
                .map(match -> {
                    UUID otherUserId = match.getUserLowId().equals(userId)
                            ? match.getUserHighId()
                            : match.getUserLowId();
                    UserProfile profile = profiles.findById(otherUserId).orElse(null);
                    String displayName = profile == null ? "Your match" : profile.getDisplayName();
                    boolean hasPhoto = profile != null && profile.getPhotoKey() != null;
                    return new SwipeDtos.MatchResponse(
                            match.getId(),
                            otherUserId,
                            displayName,
                            hasPhoto ? "/api/v1/matches/" + match.getId() + "/profile/photo" : null,
                            match.getStatus(),
                            presence.isOnline(otherUserId), match.getCreatedAt());
                })
                .toList();
    }

    private MatchRecord findMatch(UUID firstId, UUID secondId) {
        UUID lowId = firstId.compareTo(secondId) < 0 ? firstId : secondId;
        UUID highId = firstId.compareTo(secondId) < 0 ? secondId : firstId;
        return matches.findByUserLowIdAndUserHighIdAndStatus(lowId, highId, "ACTIVE").orElse(null);
    }

    private SwipeDtos.SwipeResponse response(Swipe swipe, UUID friendRequestId, MatchRecord match) {
        return new SwipeDtos.SwipeResponse(
                swipe.getId(),
                swipe.getDirection(),
                friendRequestId,
                match == null ? null : match.getId(),
                swipe.getCreatedAt());
    }
}
