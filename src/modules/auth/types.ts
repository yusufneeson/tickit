import type { preHandlerHookHandler } from "fastify";
import "@fastify/jwt";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: preHandlerHookHandler;
  }
}

export type RegisterParameters = {
  name: string;
  email: string;
  password: string;
};

type RegisterErrorCode = "REGISTER_FAILED" | "EMAIL_ALREADY_REGISTERED";

export type RegisterResult =
  | {
      ok: true;
      code: "SUCCESS_REGISTER";
      data: {
        id: number;
        role: string;
      };
    }
  | {
      ok: false;
      code: RegisterErrorCode;
    };

export type LoginParameters = {
  email: string;
  password: string;
};

export type LoginResult =
  | {
      ok: true;
      code: "LOGIN_SUCCESS";
      data: {
        id: number;
        role: string;
      };
    }
  | {
      ok: false;
      code: "LOGIN_INVALID";
    };

export type RefreshBody = { refreshToken: string };
