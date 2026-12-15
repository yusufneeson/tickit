import { Pool, PoolClient } from "pg";
import {
  ExistingOrderCheck,
  OrderParams,
  OrderResult,
  TicketWithNow,
} from "./types.js";

export function resolveExistingOrder(
  existing: ExistingOrderCheck,
  opts: OrderParams,
): OrderResult {
  if (
    existing.quantity !== opts.quantity ||
    String(existing.ticket_id) !== String(opts.ticket_id)
  ) {
    return {
      ok: false,
      code: "IDEMPOTENCY_CONFLICT",
    };
  }

  return {
    ok: true,
    code: "SUCCESS",
    data: existing,
  };
}

export async function findOrderByIdempotency(
  queryable: Pool | PoolClient,
  user_id: string,
  idemkey: string,
): Promise<ExistingOrderCheck | undefined> {
  const { rows: orderRows } = await queryable.query<ExistingOrderCheck>(
    `SELECT id, ticket_id, quantity, unit_price, status, expires_at FROM orders WHERE user_id=$1 AND idempotency_key=$2`,
    [user_id, idemkey],
  );

  return orderRows[0];
}

export async function classifyFailureReason(
  queryable: Pool | PoolClient,
  ticket_id: number,
  quantity: number,
): Promise<OrderResult> {
  const { rows: ticketRows } = await queryable.query<TicketWithNow>(
    `
      SELECT *, clock_timestamp() AS db_now
      FROM tickets WHERE id=$1
  `,
    [ticket_id],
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

  if (ticket.quota - ticket.sold <= 0) {
    return {
      ok: false,
      code: "TICKET_SOLD_OUT",
    };
  }

  const available = ticket.quota - ticket.sold - ticket.reserved;
  if (available <= 0) {
    return {
      ok: false,
      code: "TICKET_FULL_BOOKED",
    };
  }

  if (available < quantity) {
    return {
      ok: false,
      code: "TICKET_ORDER_NOT_PROCESSED",
    };
  }

  return { ok: false, code: "TICKET_ORDER_NOT_PROCESSED" };
}
