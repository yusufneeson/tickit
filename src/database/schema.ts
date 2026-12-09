import { pool } from "./pool.js";

export async function initSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user'
        CHECK(role IN ('user', 'admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE UNIQUE INDEX idx_users_email
    ON users (LOWER(email));
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS creators(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS creator_users(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      creator_id BIGINT NOT NULL REFERENCES creators(id),
      user_id BIGINT NOT NULL REFERENCES users(id),
      role TEXT NOT NULL DEFAULT 'sales'
        CHECK(role IN ('owner', 'sales')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS creator_users_unique_membership
    ON creator_users(creator_id, user_id)
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_creator_users_user
    ON creator_users(user_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS events(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      creator_id BIGINT NOT NULL REFERENCES creators(id),
      name TEXT NOT NULL,
      description TEXT NOT NULL,

      starts_at TIMESTAMPTZ NOT NULL,
      ends_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT chk_events_ends_at_gt_starts_at CHECK(ends_at > starts_at)
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_events_creator
    ON events(creator_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tickets(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      event_id BIGINT NOT NULL REFERENCES events(id),
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      quota INT NOT NULL DEFAULT 0,
      reserved INT NOT NULL DEFAULT 0,
      sold INT NOT NULL DEFAULT 0,
      price BIGINT NOT NULL CHECK (price >= 0),
      sale_price BIGINT CHECK (sale_price >= 0),
      status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'close')),
      starts_at TIMESTAMPTZ NOT NULL,
      ends_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT chk_tickets_inventory CHECK(quota >= 0 AND reserved >= 0 AND sold >= 0 AND reserved + sold <= quota),
      CONSTRAINT chk_tickets_sale_price_lte_price CHECK(sale_price IS NULL OR sale_price <= price),
      CONSTRAINT chk_tickets_ends_at_gt_starts_at CHECK(ends_at > starts_at)
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_tickets_event
    ON tickets(event_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      ticket_id BIGINT NOT NULL REFERENCES tickets(id),
      user_id BIGINT NOT NULL REFERENCES users(id),
      quantity INT NOT NULL CHECK (quantity > 0),
      unit_price BIGINT NOT NULL CHECK (unit_price >= 0),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'expired')),
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_orders_ticket
    ON orders(ticket_id)
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_orders_user
    ON orders(user_id)
  `);
}
