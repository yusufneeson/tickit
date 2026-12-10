import { parseArgs } from "node:util";
import { migration } from "./database/migration.js";
import { pool } from "./database/pool.js";

const { values: args } = parseArgs({
  options: {
    migrate: {
      type: "boolean",
      default: false,
    },
    rollback: {
      type: "boolean",
      default: false,
    },
    steps: {
      type: "string",
    },
  },
  strict: true,
});

async function main(): Promise<void> {
  if (args.migrate) {
    let steps = args.steps !== undefined ? Number(args.steps) : null;
    await migration(pool, args.rollback, steps);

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
