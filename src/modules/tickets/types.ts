export interface Ticket {
  id: number;
  event_id: number;
  name: string;
  description: string;
  quota: number;
  reserved: number;
  sold: number;
  price: string;
  sale_price: string | null;
  status: "open" | "close";
  starts_at: Date;
  ends_at: Date;
  created_at: Date;
}
