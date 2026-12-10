import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";
import { InsertedUser } from "./user-seed.js";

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

type CreatorUserSeed = {
  role: "owner" | "sales";
};

function makeCreatorUserSeed(forceOwner = false): CreatorUserSeed {
  return {
    role: forceOwner
      ? "owner"
      : faker.helpers.weightedArrayElement([
          { weight: 0.2, value: "owner" as const },
          { weight: 0.8, value: "sales" as const },
        ]),
  };
}

type InsertedCreator = { id: string; deleted_at: Date | null };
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

export async function insertCreatorUsers(
  client: PoolClient,
  creators: InsertedCreator[],
  users: InsertedUser[],
  targetPairs: number,
): Promise<number> {
  const activeCreators = creators.filter((c) => c.deleted_at === null);
  if (activeCreators.length === 0 || users.length === 0) return 0;

  const usedPairs = new Set<string>();
  const assignments: Array<{
    creatorId: string;
    userId: string;
    role: "owner" | "sales";
  }> = [];

  for (const creator of activeCreators) {
    for (const user of users) {
      const key = `${creator.id}:${user.id}`;
      if (!usedPairs.has(key)) {
        usedPairs.add(key);
        assignments.push({
          creatorId: creator.id,
          userId: user.id,
          ...makeCreatorUserSeed(true),
        });
        break;
      }
    }
  }

  let guard = 0;
  while (assignments.length < targetPairs && guard < targetPairs * 10) {
    guard++;
    const creatorId = faker.helpers.arrayElement(activeCreators).id;
    const userId = faker.helpers.arrayElement(users).id;
    const key = `${creatorId}:${userId}`;

    if (!usedPairs.has(key)) {
      usedPairs.add(key);
      assignments.push({
        creatorId,
        userId,
        ...makeCreatorUserSeed(false),
      });
    }
  }

  for (const item of assignments) {
    await client.query(
      `INSERT INTO creator_users (creator_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (creator_id, user_id) DO NOTHING`,
      [item.creatorId, item.userId, item.role],
    );
  }

  return assignments.length;
}
