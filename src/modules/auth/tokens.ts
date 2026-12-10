import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";

const REFRESH_TTL_DAYS = 30;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function issueTokens(
  app: FastifyInstance,
  db: Pool,
  user: { id: number; role: string },
) {
  const accessToken = app.jwt.sign({ sub: String(user.id), role: user.role });
  const refreshToken = randomBytes(32).toString("base64url");

  await db.query(
    `
    INSERT INTO refresh_tokens(user_id, token_hash, expires_at)
    VALUES($1, $2, NOW() + make_interval(days => $3))
  `,
    [user.id, sha256(accessToken), REFRESH_TTL_DAYS],
  );

  return { accessToken, refreshToken };
}
