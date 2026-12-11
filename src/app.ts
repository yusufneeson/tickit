import fastify from "fastify";
import { ticketRoutes } from "./modules/tickets/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import authPlugin from "./plugins/jwt.js";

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

  app.register(authPlugin);
  app.register(authRoutes, { prefix: "/auth" });

  return app;
}
