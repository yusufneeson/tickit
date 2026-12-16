import { AuthUser } from "../auth/types.js";
import { Ticket } from "../tickets/types.js";

export type OrderParams = {
  ticket_id: number;
  user: AuthUser;
  quantity: number;
  idemkey: string;
};

type OrderErrCode =
  | "TICKET_QUANTITY_INVALID"
  | "TICKET_NOT_FOUND"
  | "TICKET_NOT_AVAILABLE"
  | "TICKET_SOLD_OUT"
  | "TICKET_FULL_BOOKED"
  | "TICKET_ORDER_NOT_PROCESSED"
  | "TICKET_QUANTITY_LIMIT_EXCEEDED"
  | "IDEMPOTENCY_CONFLICT"
  | "INVALID_REQUEST"
  | "INTERNAL_ERROR";

export type OrderResult =
  | {
      ok: false;
      code: OrderErrCode;
    }
  | {
      ok: true;
      code: "SUCCESS";
      data: OrderValue;
    };

export type OrderValue = {
  id: string;
  ticket_id: string;
  quantity: number;
  unit_price: string;
  status: string;
  expires_at: Date;
};

export type ExistingOrderCheck = Pick<
  OrderValue,
  "id" | "ticket_id" | "quantity" | "unit_price" | "status" | "expires_at"
>;

export type TicketWithNow = Ticket & {
  db_now: Date;
};
