CREATE TABLE user_profiles (
    user_id UUID PRIMARY KEY REFERENCES user_accounts(id) ON DELETE CASCADE,
    display_name VARCHAR(40) NOT NULL,
    birth_date DATE NOT NULL,
    bio VARCHAR(500),
    gender VARCHAR(24) NOT NULL,
    interested_in VARCHAR(24) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE swipes (
    id UUID PRIMARY KEY,
    actor_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('LIKE', 'PASS')),
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_swipes_not_self CHECK (actor_id <> target_id),
    CONSTRAINT uq_swipes_actor_target UNIQUE (actor_id, target_id)
);

CREATE TABLE matches (
    id UUID PRIMARY KEY,
    user_low_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    user_high_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_matches_ordered_pair CHECK (user_low_id < user_high_id),
    CONSTRAINT uq_matches_pair UNIQUE (user_low_id, user_high_id)
);

CREATE INDEX ix_matches_user_low_created ON matches (user_low_id, created_at DESC);
CREATE INDEX ix_matches_user_high_created ON matches (user_high_id, created_at DESC);
CREATE INDEX ix_swipes_target_direction ON swipes (target_id, direction);
