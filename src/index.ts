import { parseArgs } from "node:util";
import { migration } from "./database/migration.js";
import { pool } from "./database/pool.js";
import { buildApp } from "./app.js";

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

let isPoolClosed = false;
async function closePoolOnce(): Promise<void> {
  if (isPoolClosed) return;
  isPoolClosed = true;
  await pool.end();
}

const app = buildApp();
app.addHook("onClose", async () => {
  await closePoolOnce();
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    try {
      await app.close();
      console.log("APP CLOSED");
    } catch (err) {
      console.error("ERROR WHILE CLOSING APP:", err);
      process.exitCode = 1;
    }
  });
}

async function main(): Promise<void> {
  if (args.migrate) {
    let steps = args.steps !== undefined ? Number(args.steps) : null;
    try {
      await migration(pool, args.rollback, steps);
    } finally {
      await closePoolOnce();
    }

    return;
  }

  try {
    app.listen({
      port: Number(process.env.PORT ?? 3000),
      host: "0.0.0.0",
    });
  } catch (err) {
    app.log.error(err);
    await app.close();
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("ERROR!", err);
  process.exitCode = 1;
});
