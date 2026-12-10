import { pool } from "../../database/pool.js";

export async function getTicketById(id: string) {
  const result = await pool.query(
    `
      SELECT
        id,
        event_id,
        name,
        description,
        quota,
        reserved,
        sold,
        (quota - reserved - sold) AS available,
        price,
        sale_price,
        status,
        starts_at,
        ends_at
      FROM tickets
      WHERE id = $1
    `,
    [id],
  );

  return result.rows[0] ?? null;
}
