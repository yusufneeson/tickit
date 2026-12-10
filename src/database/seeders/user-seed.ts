import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";

faker.seed(2026);

type UserSeed = {
  name: string;
  email: string;
  password_hash: string;
  role: "user" | "admin";
};

function makeUserSeed(): UserSeed {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const name = `${firstName} ${lastName}`;

  return {
    name,
    email: faker.internet.email({ firstName, lastName }).toLowerCase(),
    password_hash: `$2b$10$${faker.string.alphanumeric(53)}`,
    role: faker.helpers.weightedArrayElement([
      { weight: 0.9, value: "user" as const },
      { weight: 0.1, value: "admin" as const },
    ]),
  };
}

export type InsertedUser = { id: string };
export async function insertUsers(
  client: PoolClient,
  count: number,
): Promise<InsertedUser[]> {
  const rows: InsertedUser[] = [];
  for (let i = 0; i < count; i++) {
    const u = makeUserSeed();
    const res = await client.query<InsertedUser>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [u.name, u.email, u.password_hash, u.role],
    );
    rows.push(res.rows[0]);
  }
  return rows;
}
