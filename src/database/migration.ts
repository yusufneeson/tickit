import path from "node:path";
import fs from "fs/promises";
import { Pool, PoolClient } from "pg";

const MIGRATION_DIR = path.resolve(import.meta.dirname, "migrations");

async function createMigrationTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations(
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      migration_name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function getAppliedMigration(
  client: PoolClient,
  order = "ASC",
): Promise<string[]> {
  const res = await client.query<{ migration_name: string }>(
    `SELECT migration_name FROM schema_migrations ORDER BY applied_at ${order}`,
  );

  return res.rows.map((row) => row.migration_name);
}

async function getMigrationFiles(): Promise<string[]> {
  const files = await fs.readdir(MIGRATION_DIR, { withFileTypes: true });

  return files
    .filter((file) => file.isFile() && file.name.endsWith(".sql"))
    .map((file) => file.name)
    .sort((a, b) => a.localeCompare(b));
}

async function rollback(client: PoolClient, steps: number | null) {
  const applied = await getAppliedMigration(client, "DESC");
  let targets =
    typeof steps == "number" && Number.isInteger(steps)
      ? applied.slice(0, steps)
      : applied;

  if (targets.length === 0) {
    console.log("No migration to rollback");
    return;
  }

  try {
    await client.query(`BEGIN`);
    for (const mg_name of targets) {
      const sql = await fs.readFile(
        path.join(MIGRATION_DIR, `${mg_name}.down.sql`),
        "utf8",
      );

      await client.query(sql);
      await client.query(
        `DELETE FROM schema_migrations WHERE migration_name=$1`,
        [mg_name],
      );

      console.log(`${mg_name}: rollbacked`);
    }
    await client.query(`COMMIT`);
  } catch (err) {
    await client.query(`ROLLBACK`);
    throw err;
  }
}

export async function migration(
  pool: Pool,
  isRollback: boolean,
  steps: number | null,
) {
  const client = await pool.connect();
  try {
    await createMigrationTable(client);

    if (isRollback) {
      try {
        await rollback(client, steps);
      } catch (err) {
        throw err;
      } finally {
        client.release();
      }
      return;
    }

    const applied = new Set(await getAppliedMigration(client, "ASC"));
    const files = await getMigrationFiles();
    const pending = files
      .filter((file) => file.endsWith(".up.sql"))
      .map((file) => file.replace(".up.sql", ""))
      .filter((m) => !applied.has(m));

    if (pending.length == 0) {
      console.log("All migrations applied: up-to-date");
      return;
    }

    for (const mg_name of pending) {
      const sql = await fs.readFile(
        path.join(MIGRATION_DIR, `${mg_name}.up.sql`),
        "utf8",
      );
      try {
        await client.query(`BEGIN`);
        await client.query(sql);
        await client.query(
          `INSERT INTO schema_migrations (migration_name) VALUES ($1)`,
          [mg_name],
        );
        await client.query(`COMMIT`);

        console.log(`${mg_name}: applied`);
      } catch (err) {
        await client.query(`ROLLBACK`);
        throw err;
      }
    }
  } catch (err) {
    throw err;
  } finally {
    client.release();
  }
}
