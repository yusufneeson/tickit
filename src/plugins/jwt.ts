import fastifyJwt from "@fastify/jwt";
import type { FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";

export default fp(
  async (app) => {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new Error("JWT_SECRET wajib diisi, minimal 32 karakter");
    }

    await app.register(fastifyJwt, {
      secret,
      sign: { algorithm: "HS256", expiresIn: "15m" },
      // formatUser: (payload) => ({id: payload.sub, role: payload.role})
    });

    app.decorate(
      "authenticate",
      async (req: FastifyRequest, reply: FastifyReply) => {
        try {
          await req.jwtVerify();
        } catch (err) {
          return reply.code(401).send({ message: "Unauthorized" });
        }
      },
    );
  },
  { name: "auth" },
);
