import { pool } from "./database/pool.js";
import { initSchema } from "./database/schema.js";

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
