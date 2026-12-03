BEGIN;

ALTER TABLE decks
    ADD COLUMN IF NOT EXISTS points_revision BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS point_attempts (
    attempt_id SERIAL PRIMARY KEY,

    user_id INT NOT NULL
        REFERENCES users(user_id) ON DELETE CASCADE,

    deck_id INT NOT NULL
        REFERENCES decks(deck_id) ON DELETE CASCADE,

    revision BIGINT NOT NULL,

    card_ids INT[] NOT NULL
        CHECK (cardinality(card_ids) > 0),

    position INT NOT NULL DEFAULT 0,
    score INT NOT NULL DEFAULT 0,

    completed_at TIMESTAMPTZ,

    CHECK (position BETWEEN 0 AND cardinality(card_ids)),
    CHECK (score BETWEEN 0 AND position),
    CHECK (
        (completed_at IS NOT NULL) =
        (position = cardinality(card_ids))
    )
);

CREATE INDEX IF NOT EXISTS point_attempts_scores
    ON point_attempts(deck_id, revision, user_id, completed_at);

COMMIT;