import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";
import { InsertedUser } from "./user-seed.js";
import { InsertedTicket } from "./ticket-seed.js";

faker.seed(2026);

type OrderSeed = {
  quantity: number;
  status: "pending" | "paid" | "expired";
  expires_at: Date;
};

function makeOrderSeed(): OrderSeed {
  const status = faker.helpers.arrayElement([
    "pending",
    "paid",
    "expired",
  ] as const);
  const expiresAt =
    status === "expired"
      ? faker.date.recent({ days: 3 })
      : faker.date.soon({ days: 2 });

  return {
    quantity: faker.number.int({ min: 1, max: 4 }),
    status,
    expires_at: expiresAt,
  };
}

export async function insertOrders(
  client: PoolClient,
  tickets: InsertedTicket[],
  users: InsertedUser[],
  count: number,
): Promise<number> {
  if (tickets.length === 0 || users.length === 0) return 0;

  for (let i = 0; i < count; i++) {
    const ticket = faker.helpers.arrayElement(tickets);
    const user = faker.helpers.arrayElement(users);
    const ord = makeOrderSeed();
    const unitPrice = ticket.sale_price ?? ticket.price;

    await client.query(
      `INSERT INTO orders (ticket_id, user_id, quantity, unit_price, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ticket.id, user.id, ord.quantity, unitPrice, ord.status, ord.expires_at],
    );
  }
  return count;
}
