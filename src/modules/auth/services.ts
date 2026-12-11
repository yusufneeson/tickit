import { pool } from "../../database/pool.js";
import argon2 from "argon2";
import type {
  GlobalRole,
  LoginParameters,
  LoginResult,
  RegisterParameters,
  RegisterResult,
} from "./types.js";

const normalizeEmail = (e: string) => e.trim().toLowerCase();

const hashPassword = (plain: string) =>
  argon2.hash(plain, { type: argon2.argon2id });

export async function registerUser(
  opts: RegisterParameters,
): Promise<RegisterResult> {
  const passwordHash = await hashPassword(opts.password);

  try {
    const { rows } = await pool.query<{
      id: number;
      public_id: string;
      role: GlobalRole;
    }>(
      "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, public_id, role",
      [opts.name.trim(), normalizeEmail(opts.email), passwordHash],
    );

    return {
      ok: true,
      code: "REGISTER_SUCCESS",
      data: rows[0],
    };
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      return {
        ok: false,
        code: "EMAIL_ALREADY_REGISTERED",
      };
    }

    return {
      ok: false,
      code: "REGISTER_FAILED",
    };
  }
}

async function verifyPassword(
  hashed: string,
  password: string,
): Promise<boolean> {
  try {
    const ok = await argon2.verify(hashed, password);
    return ok;
  } catch (err) {
    console.error("Hash Verify", err);
    return false;
  }
}

export async function loginUser(opts: LoginParameters): Promise<LoginResult> {
  const { rows } = await pool.query<{
    id: number;
    public_id: string;
    role: GlobalRole;
    password_hash: string;
  }>(
    `
    SELECT id, public_id, password_hash, role FROM users WHERE email=$1
    `,
    [opts.email],
  );

  const user = rows[0];
  const ok = await verifyPassword(
    user?.password_hash ?? "$2b$10$dummy-password-for-timing",
    opts.password,
  );

  if (!user || !ok) {
    return {
      ok: false,
      code: "LOGIN_FAILED",
    };
  }

  return {
    ok: true,
    code: "LOGIN_SUCCESS",
    data: {
      id: user.id,
      public_id: user.public_id,
      role: user.role,
    },
  };
}

export async function getMe(public_id: string) {
  const { rows } = await pool.query<{ name: string; email: string }>(
    `
      SELECT name, email FROM users WHERE public_id = $1
    `,
    [public_id],
  );

  const user = rows[0];

  return user;
}
