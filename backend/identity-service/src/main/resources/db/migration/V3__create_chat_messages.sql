CREATE TABLE chat_messages (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    body VARCHAR(2000) NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_chat_messages_match_sent ON chat_messages (match_id, sent_at);
