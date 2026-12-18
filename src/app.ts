import fastify from "fastify";
import { ticketRoutes } from "./modules/tickets/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import authPlugin from "./plugins/jwt.js";
import expiryWorker from "./plugins/expiry-worker.js";

export function buildApp() {
  const app = fastify({
    logger: true,
  });

  app.register(authPlugin);
  app.register(expiryWorker);
  app.register(ticketRoutes, {
    prefix: "/tickets",
  });

  app.register(orderRoutes, { prefix: "/orders" });
  app.register(authRoutes, { prefix: "/auth" });

  return app;
}
