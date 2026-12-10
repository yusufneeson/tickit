import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";

faker.seed(2026);

type CreatorSeed = {
  name: string;
  deleted_at: Date | null;
};

function makeCreatorSeed(): CreatorSeed {
  return {
    name: `${faker.company.name()} ${faker.helpers.arrayElement(["Events", "Live", "Fest", "Media"])}`,
    deleted_at: faker.datatype.boolean({ probability: 0.15 })
      ? faker.date.recent({ days: 30 })
      : null,
  };
}

export type InsertedCreator = { id: string; deleted_at: Date | null };
export async function insertCreators(
  client: PoolClient,
  count: number,
): Promise<InsertedCreator[]> {
  const rows: InsertedCreator[] = [];
  for (let i = 0; i < count; i++) {
    const c = makeCreatorSeed();
    const res = await client.query<InsertedCreator>(
      `INSERT INTO creators (name, deleted_at)
       VALUES ($1, $2)
       RETURNING id, deleted_at`,
      [c.name, c.deleted_at],
    );
    rows.push(res.rows[0]);
  }
  return rows;
}
