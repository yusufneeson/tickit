import type { preHandlerHookHandler } from "fastify";
import "@fastify/jwt";

export type GlobalRole = "user" | "admin";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: preHandlerHookHandler;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role: string };
    user: AuthUser;
  }
}

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: GlobalRole;
};

export type RegisterParameters = {
  name: string;
  email: string;
  password: string;
};

type RegisterErrorCode = "REGISTER_FAILED" | "EMAIL_ALREADY_REGISTERED";

export type RegisterResult =
  | {
      ok: true;
      code: "REGISTER_SUCCESS";
      data: {
        id: number;
        public_id: string;
        role: GlobalRole;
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
        public_id: string;
        role: GlobalRole;
      };
    }
  | {
      ok: false;
      code: "LOGIN_FAILED";
    };

export type RefreshBody = { refreshToken: string };
