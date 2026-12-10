CREATE TABLE IF NOT EXISTS creator_users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    creator_id bigint NOT NULL REFERENCES creators (id),
    user_id bigint NOT NULL REFERENCES users (id),
    role text NOT NULL DEFAULT 'sales' CHECK (role IN ('owner', 'sales')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS creator_users_unique_membership ON creator_users USING btree (
    creator_id,
    user_id
);

CREATE INDEX IF NOT EXISTS idx_creator_users_user ON creator_users USING btree (user_id);
