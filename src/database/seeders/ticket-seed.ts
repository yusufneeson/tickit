import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";
import { InsertedEvent } from "./event-seed.js";

faker.seed(2026);

type TicketSeed = {
  name: string;
  description: string;
  quota: number;
  reserved: number;
  sold: number;
  price: number;
  sale_price: number | null;
  status: "open" | "close";
  starts_at: Date;
  ends_at: Date;
};

export function makeTicketSeed(
  index: number,
  eventStartsAt: Date,
  eventEndsAt: Date,
): TicketSeed {
  const quota = faker.number.int({ min: 50, max: 500 });
  const sold = faker.number.int({ min: 0, max: Math.floor(quota * 0.6) });
  const maxReserved = quota - sold;
  const reserved = faker.number.int({
    min: 0,
    max: Math.min(maxReserved, Math.floor(quota * 0.2)),
  });

  const price = faker.number.int({ min: 50, max: 1500 }) * 1000;
  const hasSale = faker.datatype.boolean({ probability: 0.4 });
  const salePrice = hasSale
    ? Math.floor((price * faker.number.int({ min: 60, max: 90 })) / 100)
    : null;

  const status: "open" | "close" =
    sold + reserved >= quota
      ? "close"
      : faker.helpers.arrayElement(["open", "close"]);

  const evStart = new Date(eventStartsAt).getTime();
  const evEnd = new Date(eventEndsAt).getTime();
  const startsAt = new Date(evStart - 1000 * 60 * 60 * 24 * 7);
  const endsAt = new Date(
    Math.max(evStart + 1000 * 60 * 60, evEnd - 1000 * 60 * 30),
  );

  return {
    name: `${faker.helpers.arrayElement(["Early Bird", "Regular", "VIP", "VVIP", "Group Pass"])} #${index + 1}`,
    description: faker.lorem.sentence(),
    quota,
    reserved,
    sold,
    price,
    sale_price: salePrice,
    status,
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

export type InsertedTicket = {
  id: string;
  price: string;
  sale_price: string | null;
};

export async function insertTickets(
  client: PoolClient,
  events: InsertedEvent[],
  perEventMin = 2,
  perEventMax = 4,
): Promise<InsertedTicket[]> {
  const rows: InsertedTicket[] = [];
  for (const ev of events) {
    const total = faker.number.int({ min: perEventMin, max: perEventMax });
    for (let i = 0; i < total; i++) {
      const t = makeTicketSeed(i, ev.starts_at, ev.ends_at);
      const res = await client.query<InsertedTicket>(
        `INSERT INTO tickets (
           event_id, name, description, quota, reserved, sold,
           price, sale_price, status, starts_at, ends_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, price, sale_price`,
        [
          ev.id,
          t.name,
          t.description,
          t.quota,
          t.reserved,
          t.sold,
          t.price,
          t.sale_price,
          t.status,
          t.starts_at,
          t.ends_at,
        ],
      );
      rows.push(res.rows[0]);
    }
  }
  return rows;
}
