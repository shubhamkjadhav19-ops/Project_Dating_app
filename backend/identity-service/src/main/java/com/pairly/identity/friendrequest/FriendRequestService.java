package com.pairly.identity.friendrequest;

import com.pairly.identity.block.UserBlockRepository;
import com.pairly.identity.matching.MatchRecord;
import com.pairly.identity.matching.MatchRepository;
import com.pairly.identity.presence.PresenceService;
import com.pairly.identity.profile.UserProfile;
import com.pairly.identity.profile.UserProfileRepository;
import com.pairly.identity.user.UserAccountRepository;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FriendRequestService {
    private static final List<FriendRequestStatus> ACTIVE_REQUEST_STATUSES =
            List.of(FriendRequestStatus.PENDING, FriendRequestStatus.ACCEPTED);

    private final FriendRequestRepository requests;
    private final MatchRepository matches;
    private final UserAccountRepository users;
    private final UserProfileRepository profiles;
    private final UserBlockRepository blocks;
    private final PresenceService presence;

    public FriendRequestService(
            FriendRequestRepository requests,
            MatchRepository matches,
            UserAccountRepository users,
            UserProfileRepository profiles,
            UserBlockRepository blocks,
            PresenceService presence) {
        this.requests = requests;
        this.matches = matches;
        this.users = users;
        this.profiles = profiles;
        this.blocks = blocks;
        this.presence = presence;
    }

    @Transactional
    public FriendRequestDtos.RequestResponse create(UUID requesterId, UUID recipientId) {
        if (requesterId.equals(recipientId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot send a request to yourself");
        }
        lockAccounts(requesterId, recipientId);
        ensureNotBlocked(requesterId, recipientId);
        UUID lowId = lowerId(requesterId, recipientId);
        UUID highId = higherId(requesterId, recipientId);
        if (matches.existsByUserLowIdAndUserHighIdAndStatus(lowId, highId, "ACTIVE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You are already matched");
        }

        var existingOutgoing = requests.findByRequesterIdAndRecipientIdAndStatus(
                requesterId, recipientId, FriendRequestStatus.PENDING);
        if (existingOutgoing.isPresent()) {
            return toResponse(existingOutgoing.get());
        }
        var existingIncoming = requests.findByRequesterIdAndRecipientIdAndStatus(
                recipientId, requesterId, FriendRequestStatus.PENDING);
        if (existingIncoming.isPresent()) {
            return toResponse(existingIncoming.get());
        }

        return toResponse(requests.save(new FriendRequest(requesterId, recipientId)));
    }

    @Transactional(readOnly = true)
    public List<FriendRequestDtos.IncomingResponse> incoming(UUID recipientId) {
        return requests.findByRecipientIdAndStatusOrderByCreatedAtDesc(
                        recipientId, FriendRequestStatus.PENDING)
                .stream()
                .map(request -> {
                    UserProfile profile = profiles.findById(request.getRequesterId()).orElse(null);
                    return new FriendRequestDtos.IncomingResponse(
                            request.getId(),
                            request.getRequesterId(),
                            profile == null ? "Pairly member" : profile.getDisplayName(),
                            presence.isOnline(request.getRequesterId()),
                            request.getStatus().name(),
                            request.getCreatedAt());
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FriendRequestDtos.RequestResponse> outgoing(UUID requesterId) {
        return requests.findByRequesterIdAndStatusOrderByCreatedAtDesc(
                        requesterId, FriendRequestStatus.PENDING)
                .stream()
                .map(FriendRequestService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FriendRequestDtos.PersonResponse> suggestions(UUID userId, int limit) {
        int boundedLimit = Math.max(1, Math.min(limit, 50));
        return profiles.findAllByUserIdNot(userId).stream()
                .filter(profile -> isAvailable(userId, profile.getUserId()))
                .limit(boundedLimit)
                .map(profile -> new FriendRequestDtos.PersonResponse(
                        profile.getUserId(),
                        profile.getDisplayName(),
                        profile.getGender(),
                        profile.getBio(),
                        presence.isOnline(profile.getUserId())))
                .toList();
    }

    @Transactional
    public FriendRequestDtos.DecisionResponse accept(UUID recipientId, UUID requestId) {
        FriendRequest initial = requests.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend request not found"));
        ensureRecipient(initial, recipientId);
        ensurePending(initial);
        lockAccounts(initial.getRequesterId(), initial.getRecipientId());
        FriendRequest request = requests.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend request not found"));
        ensureRecipient(request, recipientId);
        ensurePending(request);
        ensureNotBlocked(request.getRequesterId(), request.getRecipientId());

        UUID lowId = lowerId(request.getRequesterId(), request.getRecipientId());
        UUID highId = higherId(request.getRequesterId(), request.getRecipientId());
        MatchRecord match = matches.findByUserLowIdAndUserHighId(lowId, highId)
                .filter(existing -> "ACTIVE".equals(existing.getStatus()))
                .orElseGet(() -> matches.save(new MatchRecord(lowId, highId)));
        request.accept();
        requests.findByRequesterIdAndRecipientIdAndStatus(
                        request.getRecipientId(), request.getRequesterId(), FriendRequestStatus.PENDING)
                .ifPresent(FriendRequest::reject);
        return new FriendRequestDtos.DecisionResponse(
                request.getId(), request.getStatus().name(), match.getId());
    }

    @Transactional
    public FriendRequestDtos.DecisionResponse reject(UUID recipientId, UUID requestId) {
        FriendRequest initial = requests.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend request not found"));
        ensureRecipient(initial, recipientId);
        ensurePending(initial);
        lockAccounts(initial.getRequesterId(), initial.getRecipientId());
        FriendRequest request = requests.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend request not found"));
        ensureRecipient(request, recipientId);
        ensurePending(request);
        request.reject();
        return new FriendRequestDtos.DecisionResponse(request.getId(), request.getStatus().name(), null);
    }

    @Transactional
    public void rejectPendingBetween(UUID firstUserId, UUID secondUserId) {
        requests.findByRequesterIdAndRecipientIdAndStatus(
                        firstUserId, secondUserId, FriendRequestStatus.PENDING)
                .ifPresent(FriendRequest::reject);
        requests.findByRequesterIdAndRecipientIdAndStatus(
                        secondUserId, firstUserId, FriendRequestStatus.PENDING)
                .ifPresent(FriendRequest::reject);
    }

    private boolean isAvailable(UUID userId, UUID candidateId) {
        UUID lowId = lowerId(userId, candidateId);
        UUID highId = higherId(userId, candidateId);
        return !isBlocked(userId, candidateId)
                && !matches.existsByUserLowIdAndUserHighIdAndStatus(lowId, highId, "ACTIVE")
                && !requests.existsByRequesterIdAndRecipientIdAndStatusIn(
                        userId, candidateId, ACTIVE_REQUEST_STATUSES)
                && !requests.existsByRequesterIdAndRecipientIdAndStatusIn(
                        candidateId, userId, ACTIVE_REQUEST_STATUSES);
    }

    private void ensureRecipient(FriendRequest request, UUID recipientId) {
        if (!request.getRecipientId().equals(recipientId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the recipient can decide this request");
        }
    }

    private void ensurePending(FriendRequest request) {
        if (request.getStatus() != FriendRequestStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Friend request is no longer pending");
        }
    }

    private void lockAccounts(UUID firstId, UUID secondId) {
        List<UUID> orderedIds = List.of(firstId, secondId).stream().sorted(Comparator.naturalOrder()).toList();
        if (users.lockAccounts(orderedIds).size() != 2) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
    }

    private void ensureNotBlocked(UUID firstId, UUID secondId) {
        if (isBlocked(firstId, secondId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This user is unavailable");
        }
    }

    private boolean isBlocked(UUID firstId, UUID secondId) {
        return blocks.existsByBlockerIdAndBlockedId(firstId, secondId)
                || blocks.existsByBlockerIdAndBlockedId(secondId, firstId);
    }

    private static UUID lowerId(UUID firstId, UUID secondId) {
        return firstId.compareTo(secondId) < 0 ? firstId : secondId;
    }

    private static UUID higherId(UUID firstId, UUID secondId) {
        return firstId.compareTo(secondId) < 0 ? secondId : firstId;
    }

    private static FriendRequestDtos.RequestResponse toResponse(FriendRequest request) {
        return new FriendRequestDtos.RequestResponse(
                request.getId(),
                request.getRequesterId(),
                request.getRecipientId(),
                request.getStatus().name(),
                request.getCreatedAt());
    }
}
