import fastifyJwt from "@fastify/jwt";
import type { FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { AuthUser, GlobalRole } from "../modules/auth/types.js";
import { pool } from "../database/pool.js";

export default fp(
  async (app) => {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new Error("JWT_SECRET wajib diisi, minimal 32 karakter");
    }

    await app.register(fastifyJwt, {
      secret,
      sign: { algorithm: "HS256", expiresIn: "15m" },
    });

    app.decorate(
      "authenticate",
      async (req: FastifyRequest, reply: FastifyReply) => {
        let sub: string;

        try {
          ({ sub } = await req.jwtVerify<{ sub: string }>());
        } catch (err) {
          return reply.code(401).send({ message: "Unauthorized" });
        }

        const { rows } = await pool.query<AuthUser>(
          `SELECT id, name, email, role FROM users WHERE public_id = $1`,
          [sub],
        );
        const user = rows[0];
        if (!user) return reply.code(401).send({ message: "Unauthorized" });

        req.user = user;
      },
    );

    app.decorate("requireRole", (...roles: GlobalRole[]) => {
      return async (req: FastifyRequest, reply: FastifyReply) => {
        if (!roles.includes(req.user.role)) {
          return reply.code(403).send({ message: "Forbidden" });
        }
      };
    });
  },
  { name: "auth" },
);
