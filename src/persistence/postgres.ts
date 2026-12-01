/**
 * Lazy, shared Postgres pool used to PERSIST the OAuth 2.1 Authorization Server
 * state (clients, pending auths, codes, access + refresh tokens) so tokens
 * survive a `serve` restart and are shared across instances behind a load
 * balancer — unlike the caches (Redis/disposable), OAuth state is durable.
 *
 * Returns null when no DATABASE_URL is configured OR `pg` isn't installed — the
 * OAuth store then falls back to in-memory maps, so single-instance `serve`,
 * stdio/`npx`, and the offline smoke gate keep working with ZERO infra.
 *
 * `pg` is an OPTIONAL, CJS dependency (see package.json), required via
 * createRequire under ESM/Node16. The pool connects lazily per query.
 *
 * Configure with DATABASE_URL (or WEBCAKE_POSTGRES_URL), e.g.
 * postgres://user:pw@host:5432/webcake_storefront
 *
 * KEY DIFFERENCE vs. landing-mcp: the credential is a PAIR (jwt + wsid), so
 * oauth_codes / oauth_access_tokens / oauth_refresh_tokens carry two columns
 * (`jwt text NOT NULL` and `wsid text`) instead of a single `ljwt` column.
 */
import { createRequire } from "node:module";
import { ENC_PREFIX, seal, tokenKey } from "../auth/token-crypto.js";

const require = createRequire(import.meta.url);

/** The minimal slice of node-postgres `Pool` the OAuth store uses. */
export type PgPool = {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
  on(ev: string, cb: (...a: unknown[]) => void): unknown;
  end(): Promise<void>;
};

let cached: PgPool | null | undefined; // undefined = not yet resolved

function redactUrl(u: string): string {
  try {
    const x = new URL(u);
    if (x.password) x.password = "***";
    return x.toString();
  } catch {
    return "postgres";
  }
}

/**
 * Returns the shared Postgres pool, or null if Postgres isn't configured/available.
 * Memoized: resolves the pool (or its absence) exactly once per process.
 */
export function getPg(): PgPool | null {
  if (cached !== undefined) return cached;
  const url =
    process.env.DATABASE_URL || process.env.WEBCAKE_POSTGRES_URL;
  if (!url) return (cached = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require("pg") as { Pool: new (opts: object) => PgPool };
    const pool: PgPool = new Pool({
      connectionString: url,
      max: Number(process.env.WEBCAKE_PG_POOL_MAX) || 5,
      // Managed Postgres (Supabase, Neon, …) often requires TLS; allow opting in
      // without verifying the chain via WEBCAKE_PG_SSL=1.
      ssl: /^(1|true|yes|on)$/i.test(process.env.WEBCAKE_PG_SSL ?? "")
        ? { rejectUnauthorized: false }
        : undefined,
    });
    pool.on("error", (e: unknown) => console.error("[pg] pool error:", (e as Error)?.message ?? e));
    console.error(`[pg] OAuth store backend: ${redactUrl(url)}`);
    cached = pool;
  } catch (e: unknown) {
    console.error("[pg] unavailable, using in-memory OAuth store:", (e as Error)?.message ?? e);
    cached = null;
  }
  return cached;
}

/**
 * Create the OAuth tables if absent. Idempotent and memoized to a single
 * in-flight promise per process, so concurrent callers share one round-trip. On
 * any failure it logs and resolves false; the caller degrades to in-memory.
 *
 * Storefront schema: codes/tokens carry TWO credential columns:
 *   jwt  text NOT NULL  — the user's WebCake JWT
 *   wsid text           — the WebCake session/workspace ID (may be empty)
 */
let schemaReady: Promise<boolean> | undefined;
export function ensureOAuthSchema(pool: PgPool): Promise<boolean> {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    try {
      await pool.query(OAUTH_TABLES_SQL);
      await migrateOAuthAtRest(pool, tokenKey());
      return true;
    } catch (e: unknown) {
      console.error("[pg] OAuth schema init failed, using in-memory:", (e as Error)?.message ?? e);
      return false;
    }
  })();
  return schemaReady;
}

/** The original (pre at-rest) tables; migrateOAuthAtRest brings them up to date. */
export const OAUTH_TABLES_SQL = `
        CREATE TABLE IF NOT EXISTS oauth_clients (
          client_id     text PRIMARY KEY,
          client_name   text,
          redirect_uris jsonb NOT NULL,
          created_at    bigint NOT NULL
        );
        CREATE TABLE IF NOT EXISTS oauth_pending (
          state          text PRIMARY KEY,
          client_id      text NOT NULL,
          redirect_uri   text NOT NULL,
          code_challenge text NOT NULL,
          client_state   text,
          scope          text,
          expires_at     bigint NOT NULL
        );
        CREATE TABLE IF NOT EXISTS oauth_codes (
          code           text PRIMARY KEY,
          client_id      text NOT NULL,
          redirect_uri   text NOT NULL,
          code_challenge text NOT NULL,
          scope          text,
          jwt            text NOT NULL,
          wsid           text,
          expires_at     bigint NOT NULL
        );
        CREATE TABLE IF NOT EXISTS oauth_access_tokens (
          token      text PRIMARY KEY,
          jwt        text NOT NULL,
          wsid       text,
          scope      text,
          expires_at bigint NOT NULL
        );
        CREATE TABLE IF NOT EXISTS oauth_refresh_tokens (
          token      text PRIMARY KEY,
          jwt        text NOT NULL,
          wsid       text,
          client_id  text NOT NULL,
          scope      text,
          expires_at bigint NOT NULL
        );
      `;

const PG_SHA256 = (col: string) => `encode(sha256(convert_to(${col},'UTF8')),'hex')`;

/**
 * Idempotent at-rest migration, run on every start. Raw tokens are 43-char base64url, never
 * 64 hex, so a key that isn't 64 hex is a legacy raw token and is rewritten to its sha256 —
 * the value the code now looks up, so existing access/refresh tokens keep working.
 * jwt_hash is filled from the plaintext jwt BEFORE that jwt gets encrypted (revokeJwt needs it).
 */
export const OAUTH_AT_REST_SQL = `
  ALTER TABLE oauth_access_tokens ADD COLUMN IF NOT EXISTS jwt_hash text;
  ALTER TABLE oauth_refresh_tokens ADD COLUMN IF NOT EXISTS jwt_hash text;
  UPDATE oauth_access_tokens SET jwt_hash = ${PG_SHA256("jwt")} WHERE jwt_hash IS NULL AND jwt NOT LIKE '${ENC_PREFIX}%';
  UPDATE oauth_refresh_tokens SET jwt_hash = ${PG_SHA256("jwt")} WHERE jwt_hash IS NULL AND jwt NOT LIKE '${ENC_PREFIX}%';
  UPDATE oauth_codes SET code = ${PG_SHA256("code")} WHERE code !~ '^[0-9a-f]{64}$';
  UPDATE oauth_access_tokens SET token = ${PG_SHA256("token")} WHERE token !~ '^[0-9a-f]{64}$';
  UPDATE oauth_refresh_tokens SET token = ${PG_SHA256("token")} WHERE token !~ '^[0-9a-f]{64}$';
`;

const SEALED_TABLES = [
  ["oauth_codes", "code"],
  ["oauth_access_tokens", "token"],
  ["oauth_refresh_tokens", "token"],
] as const;

export async function migrateOAuthAtRest(pool: Pick<PgPool, "query">, key: Buffer | null): Promise<void> {
  await pool.query(OAUTH_AT_REST_SQL);
  if (!key) return; // no key yet: rows stay plaintext until a start with WEBCAKE_TOKEN_KEY set
  const plain = (col: string) => `(${col} <> '' AND ${col} NOT LIKE '${ENC_PREFIX}%')`;
  for (const [table, pk] of SEALED_TABLES) {
    for (;;) {
      const { rows } = await pool.query(
        `SELECT ${pk} AS k, jwt, wsid FROM ${table} WHERE ${plain("jwt")} OR ${plain("wsid")} LIMIT 500`
      );
      if (rows.length === 0) break;
      // seal() skips values already sealed, so a half-sealed row only gets its plaintext half encrypted.
      await pool.query(
        `UPDATE ${table} t SET jwt = v.jwt, wsid = v.wsid
         FROM unnest($1::text[], $2::text[], $3::text[]) AS v(k, jwt, wsid) WHERE t.${pk} = v.k`,
        [
          rows.map((r) => r.k),
          rows.map((r) => seal(r.jwt as string, key)),
          rows.map((r) => (r.wsid == null ? null : seal(r.wsid as string, key))),
        ]
      );
      if (rows.length < 500) break;
    }
  }
}
