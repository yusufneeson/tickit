import fastify from "fastify";

export function buildApp() {
  const app = fastify({
    logger: true,
  });

  app.get("/hello", async () => {
    return {
      hello: "world",
    };
  });

  return app;
}
