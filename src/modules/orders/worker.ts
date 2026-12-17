import { Pool } from "pg";

export async function expirePendingOrderBatch(
  pool: Pool,
  batchSize: number,
): Promise<{ expired: number; released: number }> {
  try {
    const { rows } = await pool.query<{
      expired_order_count: number;
      released_ticket_count: number;
    }>(
      `
      WITH target_orders AS (
        SELECT id
        FROM orders
        WHERE status = 'pending'
          AND expires_at <= clock_timestamp()
        ORDER BY expires_at
        LIMIT $1
        FOR UPDATE SKIP LOCKED
      ),
      expired_orders AS (
        UPDATE orders o
        SET status = 'expired'
        FROM target_orders t
        WHERE o.id = t.id
        RETURNING o.ticket_id, o.quantity
      ),
      aggregated AS (
        SELECT ticket_id, SUM(quantity) AS released_qty
        FROM expired_orders
        GROUP BY ticket_id
      ),
      updated_ticket AS (
        UPDATE tickets t
        SET reserved = t.reserved - a.released_qty
        FROM aggregated a
        WHERE t.id = a.ticket_id
        RETURNING t.id, a.released_qty
      )
      SELECT
        (SELECT COUNT(*) FROM expired_orders) AS expired_order_count,
        COALESCE((SELECT SUM(released_qty) FROM updated_ticket), 0) AS released_ticket_count
    `,
      [batchSize],
    );

    return {
      expired: rows[0]?.expired_order_count,
      released: rows[0]?.released_ticket_count,
    };
  } catch (err) {
    console.error(err);
    throw err;
  }
}
