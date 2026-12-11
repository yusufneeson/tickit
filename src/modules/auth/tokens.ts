import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { Pool, PoolClient } from "pg";
import { pool } from "../../database/pool.js";
import { GlobalRole } from "./types.js";

const REFRESH_TTL_DAYS = 30;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function issueTokens(
  app: FastifyInstance,
  user: { id: number; public_id: string; role: GlobalRole },
  client?: PoolClient,
) {
  const accessToken = app.jwt.sign({ sub: user.public_id, role: user.role });
  const refreshToken = randomBytes(32).toString("base64url");

  const db: PoolClient | Pool = client ?? pool;
  await db.query(
    `
    INSERT INTO refresh_tokens(user_id, token_hash, expires_at)
    VALUES($1, $2, NOW() + make_interval(days => $3))
  `,
    [user.id, sha256(refreshToken), REFRESH_TTL_DAYS],
  );

  return { accessToken, refreshToken };
}

export async function rotateRefreshToken(app: FastifyInstance, token: string) {
  const client = await pool.connect();
  try {
    await client.query(`BEGIN`);

    const { rows } = await client.query<{
      id: number;
      user_id: number;
      public_id: string;
      role: GlobalRole;
      revoked: boolean;
      expired: boolean;
    }>(
      `
      SELECT rt.id, rt.user_id, u.public_id, u.role,
        rt.revoked_at IS NOT NULL AS revoked,
        rt.expires_at <= NOW()    AS expired
      FROM refresh_tokens rt
      JOIN users u ON u.id = rt.user_id
      WHERE rt.token_hash = $1
      FOR UPDATE OF rt
    `,
      [sha256(token)],
    );

    const row = rows[0];

    if (!row || row.expired) {
      await client.query(`ROLLBACK`);
      return null;
    }

    if (row.revoked) {
      await client.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
        [row.user_id],
      );
      await client.query(`COMMIT`);

      return null;
    }

    await client.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id=$1`,
      [row.id],
    );
    const tokens = await issueTokens(
      app,
      {
        id: row.user_id,
        public_id: row.public_id,
        role: row.role,
      },
      client,
    );

    await client.query(`COMMIT`);

    return tokens;
  } catch (err) {
    console.error("ERROR TOKEN!", err);
    await client.query(`ROLLBACK`);
    throw err;
  } finally {
    client.release();
  }
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await pool.query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
    [sha256(token)],
  );
}
