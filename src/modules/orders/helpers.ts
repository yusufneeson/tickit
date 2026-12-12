import { Pool, PoolClient } from "pg";
import { ExistingOrderCheck, OrderParams, OrderResult } from "./types.js";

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
