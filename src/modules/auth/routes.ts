import {
  issueTokens,
  revokeRefreshToken,
  rotateRefreshToken,
} from "./tokens.js";
import { getMe, loginUser, registerUser } from "./services.js";
import { LoginParameters, RefreshBody, RegisterParameters } from "./types.js";
import type { FastifyInstance } from "fastify";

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

const loginSchema = {
  type: "object",
  required: ["email", "password"],
  additionalProperties: false,
  properties: {
    email: { type: "string", format: "email", maxLength: 254 },
    password: { type: "string", minLength: 8, maxLength: 128 },
  },
} as const;

const refreshSchema = {
  type: "object",
  required: ["refreshToken"],
  additionalProperties: false,
  properties: {
    refreshToken: { type: "string", minLength: 1, maxLength: 200 },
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

      return reply.code(201).send(
        await issueTokens(app, {
          id: registered.data.id,
          public_id: registered.data.public_id,
          role: registered.data.role,
        }),
      );
    },
  );

  app.post<{ Body: LoginParameters }>(
    "/login",
    { schema: { body: loginSchema } },
    async (req, reply) => {
      const login = await loginUser({
        email: req.body.email,
        password: req.body.password,
      });

      if (!login.ok) {
        return reply.code(401).send({
          message: "Email or password invalid",
        });
      }

      return reply.code(200).send(
        await issueTokens(app, {
          id: login.data.id,
          public_id: login.data.public_id,
          role: login.data.role,
        }),
      );
    },
  );

  app.post<{ Body: RefreshBody }>(
    "/refresh",
    { schema: { body: refreshSchema } },
    async (req, reply) => {
      const tokens = await rotateRefreshToken(app, req.body.refreshToken);
      if (!tokens)
        return reply.code(401).send({ message: "Refresh token tidak valid" });
      return tokens;
    },
  );

  app.post<{ Body: RefreshBody }>(
    "/logout",
    { schema: { body: refreshSchema } },
    async (req, reply) => {
      await revokeRefreshToken(req.body.refreshToken);
      return reply.code(204).send();
    },
  );

  app.get("/me", { preHandler: app.authenticate }, async (req, reply) => {
    const user = await getMe(req.user.public_id);
    return reply.send({
      data: user,
    });
  });
}
