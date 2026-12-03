CREATE TABLE friend_requests (
    id UUID PRIMARY KEY,
    requester_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_friend_requests_not_self CHECK (requester_id <> recipient_id)
);

CREATE INDEX ix_friend_requests_recipient_status
    ON friend_requests (recipient_id, status, created_at DESC);
CREATE UNIQUE INDEX uq_friend_requests_pending_pair
    ON friend_requests (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id))
    WHERE status = 'PENDING';

CREATE TABLE user_blocks (
    id UUID PRIMARY KEY,
    blocker_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_user_blocks_not_self CHECK (blocker_id <> blocked_id),
    CONSTRAINT uq_user_blocks_pair UNIQUE (blocker_id, blocked_id)
);
