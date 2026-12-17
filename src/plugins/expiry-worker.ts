import fp from "fastify-plugin";
import { expirePendingOrderBatch } from "../modules/orders/worker.js";
import { pool } from "../database/pool.js";

const INTERVAL_MS = 5_000;
const BATCH_SIZE = 100;
const MAX_BATCHES_PER_TICK = 20;

export default fp(
  async (app) => {
    let stopped = false;
    async function tick() {
      try {
        for (let i = 0; i < MAX_BATCHES_PER_TICK && !stopped; i++) {
          const { expired, released } = await expirePendingOrderBatch(
            pool,
            BATCH_SIZE,
          );
        }
      } catch (err) {}
    }
  },
  { name: "expiry-order" },
);
