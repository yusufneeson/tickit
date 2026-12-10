CREATE TABLE IF NOT EXISTS tickets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id bigint NOT NULL REFERENCES events (id),
    name text NOT NULL,
    description text NOT NULL,
    quota int NOT NULL DEFAULT 0,
    reserved int NOT NULL DEFAULT 0,
    sold int NOT NULL DEFAULT 0,
    price bigint NOT NULL CHECK (price >= 0),
    sale_price bigint CHECK (sale_price >= 0),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'close')),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_tickets_inventory CHECK (quota >= 0
    AND reserved >= 0
    AND sold >= 0
    AND reserved + sold <= quota),
    CONSTRAINT chk_tickets_sale_price_lte_price CHECK (sale_price IS NULL
    OR sale_price <= price),
    CONSTRAINT chk_tickets_ends_at_gt_starts_at CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_tickets_event ON tickets USING btree (event_id);
