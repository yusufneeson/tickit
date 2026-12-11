ALTER TABLE users
    DROP COLUMN IF EXISTS public_id;

DROP INDEX IF EXISTS idx_users_public_id;
