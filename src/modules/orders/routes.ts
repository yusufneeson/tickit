import { FastifyInstance } from "fastify";
import { createOrder } from "./services.js";

interface CreateOrderBody {
  ticket_id: number;
  quantity: number;
}
export function orderRoutes(app: FastifyInstance) {
  app.post<{ Body: CreateOrderBody }>(
    "/",
    {
      onRequest: app.authenticate,
      schema: {
        body: {
          type: "object",
          required: ["ticket_id", "quantity"],
          properties: {
            ticket_id: { type: "number" },
            quantity: { type: "number" },
          },
        },
      },
    },
    async (request, reply) => {
      const order = await createOrder({
        ticket_id: request.body.ticket_id,
        user: request.user,
        quantity: request.body.quantity,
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
