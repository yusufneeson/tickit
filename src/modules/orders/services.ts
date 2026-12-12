import { pool } from "../../database/pool.js";
import { findOrderByIdempotency, resolveExistingOrder } from "./helpers.js";
import type {
  OrderParams,
  OrderResult,
  OrderValue,
  TicketWithNow,
} from "./types.js";

const ORDER_EXPIRES_IN_MINUTES = 10;
export async function createOrder(opts: OrderParams): Promise<OrderResult> {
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

  const { rows: ticketRows } = await pool.query<TicketWithNow>(
    `
      SELECT *, NOW() AS db_now
      FROM tickets WHERE id=$1
  `,
    [opts.ticket_id],
  );
  const ticket = ticketRows[0];

  if (!ticket) {
    return { ok: false, code: "TICKET_NOT_FOUND" };
  }

  const now = new Date(ticket.db_now).getTime();

  if (
    ticket.status === "close" ||
    now < new Date(ticket.starts_at).getTime() ||
    now >= new Date(ticket.ends_at).getTime()
  ) {
    return {
      ok: false,
      code: "TICKET_NOT_AVAILABLE",
    };
  }

  const available = ticket.quota - ticket.sold - ticket.reserved;

  if (ticket.quota - ticket.sold <= 0) {
    return {
      ok: false,
      code: "TICKET_SOLD_OUT",
    };
  }

  if (available <= 0) {
    return {
      ok: false,
      code: "TICKET_FULL_BOOKED",
    };
  }

  if (available < opts.quantity) {
    return {
      ok: false,
      code: "TICKET_ORDER_NOT_PROCCESSED",
    };
  }

  const client = await pool.connect();
  try {
    await client.query(`BEGIN`);

    const { rows: priceRows } = await client.query<{ unit_price: string }>(
      `
        SELECT COALESCE(sale_price, price) AS unit_price
        FROM tickets
        WHERE id = $1
      `,
      [opts.ticket_id],
    );

    if (!priceRows[0]) {
      await client.query(`ROLLBACK`);
      return { ok: false, code: "TICKET_NOT_FOUND" };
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
        opts.ticket_id,
        opts.user.id,
        opts.quantity,
        priceRows[0].unit_price,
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

    const { rows: reserveRows } = await client.query<{ id: string }>(
      `
      UPDATE tickets
      SET reserved=reserved+$1
      WHERE id = $2
        AND status = 'open'
        AND starts_at <= NOW()
        AND ends_at > NOW()
        AND quota - sold - reserved >= $1
      RETURNING id
    `,
      [opts.quantity, opts.ticket_id],
    );
    const reserveTicket = reserveRows[0];

    if (!reserveTicket) {
      await client.query(`ROLLBACK`);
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
