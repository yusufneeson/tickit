import { pool } from "../../database/pool.js";
import {
  classifyFailureReason,
  findOrderByIdempotency,
  resolveExistingOrder,
} from "./helpers.js";
import type { OrderParams, OrderResult, OrderValue } from "./types.js";

const ORDER_EXPIRES_IN_MINUTES = 10;
export async function createOrder(opts: OrderParams): Promise<OrderResult> {
  if (!opts.idemkey || !opts.user?.id || !opts.ticket_id) {
    return { ok: false, code: "INVALID_REQUEST" };
  }

  if (!Number.isInteger(opts.quantity) || opts.quantity <= 0) {
    return {
      ok: false,
      code: "TICKET_QUANTITY_INVALID",
    };
  }

  const existingBefore = await findOrderByIdempotency(
    pool,
    opts.user.id,
    opts.idemkey,
  );
  if (existingBefore) {
    return resolveExistingOrder(existingBefore, opts);
  }

  const client = await pool.connect();
  try {
    await client.query(`BEGIN`);

    const { rows: reserveRows } = await client.query<{
      id: string;
      unit_price: string;
    }>(
      `
      UPDATE tickets
      SET reserved=reserved+$1
      WHERE id = $2
        AND status = 'open'
        AND starts_at <= NOW()
        AND ends_at > NOW()
        AND quota - sold - reserved >= $1
      RETURNING id, COALESCE(sale_price, price) AS unit_price
    `,
      [opts.quantity, opts.ticket_id],
    );
    const reserveTicket = reserveRows[0];

    if (!reserveTicket) {
      await client.query(`ROLLBACK`);
      return await classifyFailureReason(client, opts.ticket_id, opts.quantity);
    }

    const { rows: insOrderRows } = await client.query<OrderValue>(
      `
        INSERT INTO orders(ticket_id, user_id, quantity, unit_price, status, expires_at, idempotency_key)
        VALUES
          ($1, $2, $3, $4, 'pending', NOW() + make_interval(mins => $5), $6 )
        ON CONFLICT (user_id, idempotency_key) DO NOTHING
        RETURNING id, ticket_id, quantity, unit_price, status, expires_at
      `,
      [
        reserveTicket.id,
        opts.user.id,
        opts.quantity,
        reserveTicket.unit_price,
        ORDER_EXPIRES_IN_MINUTES,
        opts.idemkey,
      ],
    );
    const inserted = insOrderRows[0];

    if (!inserted) {
      await client.query(`ROLLBACK`);
      const existingAfterRace = await findOrderByIdempotency(
        client,
        opts.user.id,
        opts.idemkey,
      );
      if (existingAfterRace) {
        return resolveExistingOrder(existingAfterRace, opts);
      }
      return {
        ok: false,
        code: "TICKET_ORDER_NOT_PROCCESSED",
      };
    }

    await client.query(`COMMIT`);
    return {
      ok: true,
      code: "SUCCESS",
      data: inserted,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Rollback failed:", rollbackError);
    }

    console.error("Order error:", err);
    return {
      ok: false,
      code: "TICKET_ORDER_NOT_PROCCESSED",
    };
  } finally {
    client.release();
  }
}
