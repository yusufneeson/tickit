import type { FastifyInstance } from "fastify";
import { issueTokens } from "./tokens.js";
import { registerUser } from "./services.js";
import { RegisterParameters } from "./types.js";

const credentialsSchema = {
  type: "object",
  required: ["name", "email", "password"],
  additionalProperties: false,
  properties: {
    name: { type: "string", maxLength: 254 },
    email: { type: "string", format: "email", maxLength: 254 },
    password: { type: "string", minLength: 8, maxLength: 128 },
  },
} as const;

export async function authRoutes(app: FastifyInstance) {
  app.post<{ Body: RegisterParameters }>(
    "/register",
    { schema: { body: credentialsSchema } },
    async (req, reply) => {
      const registered = await registerUser({
        name: req.body.name,
        email: req.body.email,
        password: req.body.password,
      });

      if (registered.code == "EMAIL_ALREADY_REGISTERED") {
        return reply.code(409).send({ message: "Email already registered" });
      }

      if (!registered.ok) {
        return reply.code(500).send({ message: "Registration failed" });
      }

      if (registered.ok) {
        return reply.code(201).send(
          await issueTokens(app, {
            id: registered.data.id,
            role: registered.data.role,
          }),
        );
      }
    },
  );
}
