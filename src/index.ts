import { pool } from "./database/pool.js";
import { initSchema } from "./database/schema.js";

const args = process.argv.slice(2);

async function main(): Promise<void> {
  if (args.includes("--migrate")) {
    console.log("write schema");
    await initSchema();
    return;
  }

  console.log("Main");
}

main()
  .catch((err) => {
    console.error("ERROR!", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
