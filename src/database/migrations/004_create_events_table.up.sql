CREATE TABLE IF NOT EXISTS events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    creator_id bigint NOT NULL REFERENCES creators (id),
    name text NOT NULL,
    description text NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_events_ends_at_gt_starts_at CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_events_creator ON events USING btree (creator_id);
