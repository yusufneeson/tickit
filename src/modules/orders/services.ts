import { pool } from "../../database/pool.js";
import { Ticket } from "../tickets/types.js";

interface OrderParameter {
  ticket_id: number;
  quantity: number;
}

interface OrderResult {
  ok: boolean;
  code: string;
}

type TicketWithNow = Ticket & {
  db_now: Date;
};

export async function createOrder(opts: OrderParameter): Promise<OrderResult> {
  if (!Number.isInteger(opts.quantity) || opts.quantity <= 0) {
    return {
      ok: false,
      code: "TICKET_QUANTITY_INVALID",
    };
  }

  const resTicket = await pool.query<TicketWithNow>(
    `
      SELECT *, NOW() AS db_now
      FROM tickets WHERE id=$1
  `,
    [opts.ticket_id],
  );

  if (resTicket.rowCount === 0) {
    return { ok: false, code: "TICKET_NOT_FOUND" };
  }

  const ticket = resTicket.rows[0];
  const now = new Date(ticket.db_now).getTime();

  if (ticket.status === "close") {
    return {
      ok: false,
      code: "TICKET_NOT_AVAILABLE",
    };
  }

  if (
    now < new Date(ticket.starts_at).getTime() ||
    now >= new Date(ticket.ends_at).getTime()
  ) {
    return {
      ok: false,
      code: "TICKET_NOT_IN_TIME",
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

  const resReserve = await pool.query(
    `
    UPDATE tickets
    SET reserved=reserved+$1
    WHERE id = $2
      AND status = 'open'
      AND starts_at <= NOW()
      AND ends_at > NOW()
      AND quota - sold - reserved >= $1
    RETURNING *
  `,
    [opts.quantity, opts.ticket_id],
  );

  console.log(resReserve);

  if (resReserve.rowCount === 0) {
    return {
      ok: false,
      code: "TICKET_ORDER_NOT_PROCCESSED",
    };
  }

  return {
    ok: true,
    code: "SUCCESS",
  };
}
