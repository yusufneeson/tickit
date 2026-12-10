import fastify from "fastify";
import { ticketRoutes } from "./modules/tickets/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";

export function buildApp() {
  const app = fastify({
    logger: true,
  });

  app.get("/hello", async () => {
    return {
      hello: "world",
    };
  });

  app.register(ticketRoutes, {
    prefix: "/tickets",
  });

  app.register(orderRoutes, { prefix: "/orders" });

  return app;
}
