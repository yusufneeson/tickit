import { pool } from "./db.js";

async function initSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function main(): Promise<void> {
  await initSchema();
}

main()
  .catch((err) => {
    console.error("ERROR!", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });

console.log("Kajal");
