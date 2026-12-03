package com.pairly.identity.block;

import com.pairly.identity.friendrequest.FriendRequestService;
import com.pairly.identity.matching.MatchRecord;
import com.pairly.identity.matching.MatchRepository;
import com.pairly.identity.user.UserAccountRepository;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BlockService {
    private final UserBlockRepository blocks;
    private final UserAccountRepository users;
    private final MatchRepository matches;
    private final FriendRequestService friendRequests;

    public BlockService(
            UserBlockRepository blocks,
            UserAccountRepository users,
            MatchRepository matches,
            FriendRequestService friendRequests) {
        this.blocks = blocks;
        this.users = users;
        this.matches = matches;
        this.friendRequests = friendRequests;
    }

    @Transactional
    public void block(UUID blockerId, UUID blockedId) {
        if (blockerId.equals(blockedId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot block your own account");
        }
        List<UUID> orderedIds = List.of(blockerId, blockedId).stream().sorted(Comparator.naturalOrder()).toList();
        if (users.lockAccounts(orderedIds).size() != 2) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        if (!blocks.existsByBlockerIdAndBlockedId(blockerId, blockedId)) {
            blocks.save(new UserBlock(blockerId, blockedId));
        }

        UUID lowId = orderedIds.get(0);
        UUID highId = orderedIds.get(1);
        matches.findByUserLowIdAndUserHighId(lowId, highId)
                .filter(match -> "ACTIVE".equals(match.getStatus()))
                .ifPresent(MatchRecord::block);
        friendRequests.rejectPendingBetween(blockerId, blockedId);
    }

    @Transactional
    public void unblock(UUID blockerId, UUID blockedId) {
        blocks.findByBlockerIdAndBlockedId(blockerId, blockedId).ifPresent(blocks::delete);
    }
}
