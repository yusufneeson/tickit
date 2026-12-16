CREATE INDEX IF NOT EXISTS idx_orders_user_ticket_pending ON orders USING btree (user_id, ticket_id)
INCLUDE (quantity)
WHERE status = 'pending';
