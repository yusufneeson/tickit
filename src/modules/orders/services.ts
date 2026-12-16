import { pool } from "../../database/pool.js";
import {
  classifyFailureReason,
  findOrderByIdempotency,
  resolveExistingOrder,
} from "./helpers.js";
import type { OrderParams, OrderResult, OrderValue } from "./types.js";

const ORDER_EXPIRES_IN_MINUTES = 10;
const MAX_QUANTITY_PENDING_PERUSER = 8;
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

  if (opts.quantity > MAX_QUANTITY_PENDING_PERUSER) {
    return {
      ok: false,
      code: "TICKET_QUANTITY_LIMIT_EXCEEDED",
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

  let destroyClient = false;
  try {
    await client.query(`BEGIN`);

    await client.query(
      `
      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )
    `,
      [`user_order:${opts.user.id}`],
    );

    const existingLocked = await findOrderByIdempotency(
      client,
      opts.user.id,
      opts.idemkey,
    );
    if (existingLocked) {
      await client.query(`ROLLBACK`);
      return resolveExistingOrder(existingLocked, opts);
    }

    const { rows: limitRows } = await client.query<{ pending: number }>(
      `
      SELECT COALESCE(SUM(quantity), 0) AS pending
      FROM orders
      WHERE user_id = $1
        AND ticket_id = $2
        AND status = 'pending'
        AND expires_at > clock_timestamp()
      `,
      [opts.user.id, opts.ticket_id],
    );

    if (
      Number(limitRows[0]?.pending ?? 0) + opts.quantity >
      MAX_QUANTITY_PENDING_PERUSER
    ) {
      await client.query(`ROLLBACK`);
      return {
        ok: false,
        code: "TICKET_QUANTITY_LIMIT_EXCEEDED",
      };
    }

    const { rows: insOrderRows } = await client.query<OrderValue>(
      `
        INSERT INTO orders(ticket_id, user_id, quantity, unit_price, status, expires_at, idempotency_key)
        SELECT t.id, $2, $3, COALESCE(t.sale_price,t.price), 'pending', clock_timestamp() + make_interval(mins => $4), $5
        FROM tickets t WHERE t.id = $1
        ON CONFLICT (user_id, idempotency_key) DO NOTHING
        RETURNING id, ticket_id, quantity, unit_price, status, expires_at
      `,
      [
        opts.ticket_id,
        opts.user.id,
        opts.quantity,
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
        code: "TICKET_NOT_FOUND",
      };
    }

    const { rows: reserveRows } = await client.query<{
      id: string;
      unit_price: string;
    }>(
      `
      UPDATE tickets
      SET reserved=reserved+$1
      WHERE id = $2
        AND status = 'open'
        AND starts_at <= clock_timestamp()
        AND ends_at > clock_timestamp()
        AND quota - sold - reserved >= $1
        AND COALESCE(sale_price, price) = $3
      RETURNING id, COALESCE(sale_price, price) AS unit_price
    `,
      [opts.quantity, opts.ticket_id, inserted.unit_price],
    );
    const reserveTicket = reserveRows[0];

    if (!reserveTicket) {
      await client.query(`ROLLBACK`);
      return await classifyFailureReason(client, opts.ticket_id, opts.quantity);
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
      destroyClient = true;
      console.error("Rollback failed:", rollbackError);
    }

    console.error("Order error:", err);
    return {
      ok: false,
      code: "INTERNAL_ERROR",
    };
  } finally {
    client.release(destroyClient);
  }
}
