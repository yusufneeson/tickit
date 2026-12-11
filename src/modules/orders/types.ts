import { AuthUser } from "../auth/types.js";

export type OrderParameter = {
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
  | "TICKET_ORDER_NOT_PROCCESSED"
  | "IDEMPOTENCY_CONFLICT";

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
