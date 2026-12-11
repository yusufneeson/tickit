import { pool } from "../../database/pool.js";
import { AuthUser } from "../auth/types.js";
import { Ticket } from "../tickets/types.js";

interface OrderParameter {
  ticket_id: number;
  user: AuthUser;
  quantity: number;
  idemkey: string;
}

interface OrderResult {
  ok: boolean;
  code: string;
}

type TicketWithNow = Ticket & {
  db_now: Date;
};

const ORDER_EXPIRES_IN_MINUTES = 10;
export async function createOrder(opts: OrderParameter): Promise<OrderResult> {
  if (!Number.isInteger(opts.quantity) || opts.quantity <= 0) {
    return {
      ok: false,
      code: "TICKET_QUANTITY_INVALID",
    };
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

  const client = await pool.connect();
  try {
    await client.query(`BEGIN`);

    const { rows: orderRows } = await client.query<{
      ticket_id: string;
      quantity: number;
    }>(
      `SELECT ticket_id, quantity FROM orders WHERE expires_at > NOW() AND user_id=$1 AND idempotency_key=$2`,
      [opts.user.id, opts.idemkey],
    );
    const orderCheck = orderRows[0];
    console.log(opts.idemkey, orderCheck);
    if (orderCheck) {
      if (
        orderCheck.quantity !== opts.quantity ||
        Number(orderCheck.ticket_id) !== opts.ticket_id
      ) {
        return {
          ok: false,
          code: "IDEMPOTENCY_CONFLICT",
        };
      }

      return {
        ok: true,
        code: "SUCCESS_IDEMPOTENCY",
      };
    }

    const { rows: reserveRows } = await client.query<{
      id: number;
      unit_price: number;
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
      return {
        ok: false,
        code: "TICKET_ORDER_NOT_PROCCESSED",
      };
    }

    const { rows } = await client.query(
      `
        INSERT INTO orders(ticket_id, user_id, quantity, unit_price, status, expires_at, idempotency_key)
        VALUES
          ($1, $2, $3, $4, 'pending', NOW() + make_interval(mins => $5), $6 )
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

    await client.query(`COMMIT`);
    return {
      ok: true,
      code: "SUCCESS",
    };
  } catch (err) {
    await client.query(`ROLLBACK`);

    console.error(err);
    return {
      ok: false,
      code: "TICKET_ORDER_NOT_PROCCESSED",
    };
  } finally {
    client.release();
  }
}
