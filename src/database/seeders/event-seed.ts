import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";
import { InsertedCreator } from "./creator-seed.js";

faker.seed(2026);
type EventSeed = {
  name: string;
  description: string;
  starts_at: Date;
  ends_at: Date;
};

function makeEventSeed(): EventSeed {
  const startsAt = faker.date.between({
    from: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14),
    to: new Date(Date.now() + 1000 * 60 * 60 * 24 * 90),
  });
  const durationHours = faker.number.int({ min: 2, max: 72 });
  const endsAt = new Date(startsAt.getTime() + durationHours * 60 * 60 * 1000);

  return {
    name: `${faker.word.adjective()} ${faker.helpers.arrayElement(["Concert", "Summit", "Expo", "Showcase", "Workshop"])} ${faker.number.int({ min: 2026, max: 2027 })}`,
    description: faker.lorem.paragraph(),
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

export type InsertedEvent = { id: string; starts_at: Date; ends_at: Date };

export async function insertEvents(
  client: PoolClient,
  creators: InsertedCreator[],
  count: number,
): Promise<InsertedEvent[]> {
  const activeCreators = creators.filter((c) => c.deleted_at === null);
  if (activeCreators.length === 0) return [];

  const rows: InsertedEvent[] = [];
  for (let i = 0; i < count; i++) {
    const creator = faker.helpers.arrayElement(activeCreators);
    const ev = makeEventSeed();
    const res = await client.query<InsertedEvent>(
      `INSERT INTO events (creator_id, name, description, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, starts_at, ends_at`,
      [creator.id, ev.name, ev.description, ev.starts_at, ev.ends_at],
    );
    rows.push(res.rows[0]);
  }
  return rows;
}
