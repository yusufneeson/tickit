import type { FastifyInstance } from "fastify";
import { getTicketById } from "./service.js";

export async function ticketRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>(
    "/:id",
    {
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: {
              type: "string",
              pattern: "^[0-9]+$",
            },
          },
        },
      },
    },
    async (request, reply) => {
      const ticket = await getTicketById(request.params.id);

      if (!ticket) {
        return reply.code(404).send({
          message: "Ticket not found",
        });
      }

      return ticket;
    },
  );
}
