import fp from "fastify-plugin";
import { expirePendingOrderBatch } from "../modules/orders/worker.js";
import { pool } from "../database/pool.js";

const INTERVAL_MS = 5_000;
const BATCH_SIZE = 100;
const MAX_BATCHES_PER_TICK = 20;

export default fp(
  async (app) => {
    let stopped = false;
    let timer: NodeJS.Timeout | undefined;
    let running: Promise<void> = Promise.resolve();
    async function tick() {
      try {
        for (let i = 0; i < MAX_BATCHES_PER_TICK && !stopped; i++) {
          const { expired } = await expirePendingOrderBatch(pool, BATCH_SIZE);
          if (expired > 0)
            app.log.info({ expired }, "Job expiry-order reserved release");
          if (expired < BATCH_SIZE) return;
        }
      } catch (err) {
        app.log.error({ err }, "Job expiry-order failed");
      }
    }

    function schedule() {
      if (stopped) return;
      timer = setTimeout(() => {
        running = tick().finally(schedule);
      }, INTERVAL_MS);
    }

    schedule();

    app.addHook("onClose", async () => {
      stopped = true;
      if (timer) clearTimeout(timer);

      await running;
    });
  },
  { name: "expiry-order" },
);
