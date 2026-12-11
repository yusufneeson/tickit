import type { FastifyInstance } from "fastify";
import { createOrder } from "./services.js";

interface CreateOrderBody {
  ticket_id: number;
  quantity: number;
}

const createOrderSchema = {
  headers: {
    type: "object",
    required: ["x-idempotency-key"],
    properties: {
      "x-idempotency-key": { type: "string", minLength: 32, maxLength: 36 },
    },
  },
  body: {
    type: "object",
    required: ["ticket_id", "quantity"],
    properties: {
      ticket_id: { type: "number" },
      quantity: { type: "number" },
    },
  },
} as const;

export function orderRoutes(app: FastifyInstance) {
  app.post<{ Body: CreateOrderBody; Headers: { "x-idempotency-key": string } }>(
    "/create",
    {
      onRequest: app.authenticate,
      schema: createOrderSchema,
    },
    async (request, reply) => {
      const order = await createOrder({
        ticket_id: request.body.ticket_id,
        user: request.user,
        quantity: request.body.quantity,
        idemkey: request.headers["x-idempotency-key"],
      });

      if (!order.ok) {
        return reply.code(404).send({
          message: order.code,
        });
      }

      return order;
    },
  );
}
