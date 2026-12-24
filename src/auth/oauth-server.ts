/**
 * A THIN OAuth 2.1 Authorization Server, embedded in the MCP server itself.
 *
 * Ported from webcake-landing-mcp with one key adaptation: the credential is a
 * PAIR (jwt + wsid) instead of a single `ljwt`. The consent page is the
 * storefront's /mcp-storefront (not /mcp-connect), and the /oauth/callback
 * receives both `token` (jwt) and `wsid` from the SPA. Both are stored against
 * the authorization code and carried through to the access token so the HTTP
 * layer can inject BOTH x-webcake-jwt AND x-webcake-session-id headers.
 *
 * STORE: Postgres when DATABASE_URL is set (tokens survive a `serve` restart and
 * are shared across instances behind a load balancer), else in-memory maps
 * (single-instance `serve`, stdio/`npx`, offline tests). Both implement the same
 * async `OAuthStore` interface; the rest of this module is backend-agnostic.
 *
 * CACHE: Redis (when REDIS_URL is set) caches access_token → {jwt,wsid} so
 * /mcp requests avoid a Postgres round-trip on every call. Postgres remains the
 * source of truth; a Redis miss just falls through to Postgres. On Redis
 * absence / error the lookup goes directly to the store.
 *
 * AT REST (token-crypto.ts): codes and access/refresh tokens are stored and looked up by
 * sha256hex(token) — every store/Redis call below receives the hash, never the token — and
 * Postgres/Redis hold jwt/wsid AES-256-GCM sealed under WEBCAKE_TOKEN_KEY.
 *
 * All exported state functions are async — callers (src/http.ts) already await them.
 * All exported function names and signatures are IDENTICAL to the previous version
 * so http.ts requires no changes.
 */
import { jwtExpired } from "../api.js";
import { randomBytes, createHash } from "node:crypto";
import { getPg, ensureOAuthSchema, type PgPool } from "../persistence/postgres.js";
import { getRedis, type RedisLike } from "../persistence/redis.js";
import { seal, sha256hex, unseal } from "./token-crypto.js";
import { assertPublicUrl, ssrfGuardOn } from "../ssrf.js";

// ---- TTLs (override via env where useful) ----------------------------------
const TEN_MIN = 10 * 60 * 1000;
const ACCESS_TTL = Number(process.env.WEBCAKE_OAUTH_ACCESS_TTL_MS) || 60 * 60 * 1000; // 1h
const REFRESH_TTL = Number(process.env.WEBCAKE_OAUTH_REFRESH_TTL_MS) || 30 * 24 * 60 * 60 * 1000; // 30d
const CODE_TTL = TEN_MIN;
// 30 min: the user may have to log in to PancakeID (and pick a workspace) before consenting.
export const PENDING_TTL = 30 * 60 * 1000;

// Redis key prefix + TTL for the access-token cache (slightly shorter than ACCESS_TTL
// so stale cache entries never outlive the canonical Postgres row).
const REDIS_TOKEN_PREFIX = "wc:at:";
const REDIS_TOKEN_TTL_MS = ACCESS_TTL - 60_000; // 1 min earlier than token expiry

// ---- Records ---------------------------------------------------------------
export type OAuthClient = {
  client_id: string;
  client_name?: string;
  redirect_uris: string[];
  created_at: number;
};

/** A started /authorize request, parked while the user logs in via /mcp-storefront. */
type PendingAuth = {
  client_id: string;
  redirect_uri: string; // the CLIENT's (Claude/ChatGPT) callback
  code_challenge: string;
  state?: string; // the CLIENT's state, echoed back verbatim
  scope?: string;
  expiresAt: number;
};

/** Storefront credential pair — both jwt AND wsid are required. */
export type StorefrontCred = { jwt: string; wsid: string };

/** An issued authorization code, exchanged once at /token. */
type AuthCode = {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope?: string;
  cred: StorefrontCred;
  expiresAt: number;
};

type AccessToken = { cred: StorefrontCred; scope?: string; expiresAt: number };
type RefreshToken = { cred: StorefrontCred; client_id: string; scope?: string; expiresAt: number };

function now(): number {
  return Date.now();
}

function token(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

// ===========================================================================
// Store abstraction: one async interface, two backends (memory + Postgres).
// ===========================================================================
interface OAuthStore {
  putClient(c: OAuthClient): Promise<void>;
  getClient(id: string): Promise<OAuthClient | undefined>;

  putPending(state: string, p: PendingAuth): Promise<void>;
  takePending(state: string): Promise<PendingAuth | undefined>; // get + delete (one-time)
  peekPending(state: string): Promise<PendingAuth | undefined>; // read only (consent page)

  putCode(code: string, c: AuthCode): Promise<void>;
  takeCode(code: string): Promise<AuthCode | undefined>; // get + delete (one-time)

  putAccess(t: string, a: AccessToken): Promise<void>;
  getAccess(t: string): Promise<AccessToken | undefined>;

  putRefresh(t: string, r: RefreshToken): Promise<void>;
  takeRefresh(t: string): Promise<RefreshToken | undefined>; // get + delete (rotated)

  revoke(t: string): Promise<void>; // best-effort: drop an access AND/OR refresh token
  revokeJwt(jwt: string): Promise<string[]>; // drop every token wrapping this JWT; returns the access-token hashes dropped
}

// ---- In-memory store (default; no DATABASE_URL) ----------------------------
class MemoryStore implements OAuthStore {
  private clients = new Map<string, OAuthClient>();
  private pending = new Map<string, PendingAuth>();
  private codes = new Map<string, AuthCode>();
  private access = new Map<string, AccessToken>();
  private refresh = new Map<string, RefreshToken>();

  /** Lazy sweep of anything expired — cheap, called on the hot paths. */
  private sweep(): void {
    const t = now();
    for (const [k, v] of this.pending) if (v.expiresAt < t) this.pending.delete(k);
    for (const [k, v] of this.codes) if (v.expiresAt < t) this.codes.delete(k);
    for (const [k, v] of this.access) if (v.expiresAt < t) this.access.delete(k);
    for (const [k, v] of this.refresh) if (v.expiresAt < t) this.refresh.delete(k);
  }

  async putClient(c: OAuthClient) { this.clients.set(c.client_id, c); }
  async getClient(id: string) { return this.clients.get(id); }
  async putPending(state: string, p: PendingAuth) { this.sweep(); this.pending.set(state, p); }
  async takePending(state: string) {
    this.sweep();
    const p = this.pending.get(state);
    this.pending.delete(state);
    return p && p.expiresAt >= now() ? p : undefined;
  }
  async peekPending(state: string) {
    const p = this.pending.get(state);
    return p && p.expiresAt >= now() ? p : undefined;
  }
  async putCode(code: string, c: AuthCode) { this.codes.set(code, c); }
  async takeCode(code: string) {
    this.sweep();
    const c = this.codes.get(code);
    this.codes.delete(code);
    return c && c.expiresAt >= now() ? c : undefined;
  }
  async putAccess(t: string, a: AccessToken) { this.access.set(t, a); }
  async getAccess(t: string) {
    const a = this.access.get(t);
    if (a && a.expiresAt < now()) { this.access.delete(t); return undefined; }
    return a;
  }
  async putRefresh(t: string, r: RefreshToken) { this.refresh.set(t, r); }
  async takeRefresh(t: string) {
    this.sweep();
    const r = this.refresh.get(t);
    this.refresh.delete(t);
    return r && r.expiresAt >= now() ? r : undefined;
  }
  async revoke(t: string) { this.access.delete(t); this.refresh.delete(t); }
  async revokeJwt(jwt: string) {
    const dropped: string[] = [];
    for (const [k, v] of this.access) if (v.cred.jwt === jwt) { this.access.delete(k); dropped.push(k); }
    for (const [k, v] of this.refresh) if (v.cred.jwt === jwt) this.refresh.delete(k);
    return dropped;
  }
}

// ---- Postgres store (when DATABASE_URL is set) -----------------------------
class PgStore implements OAuthStore {
  constructor(private pool: PgPool) {}

  async putClient(c: OAuthClient) {
    await this.pool.query(
      `INSERT INTO oauth_clients (client_id, client_name, redirect_uris, created_at)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (client_id) DO UPDATE SET client_name=$2, redirect_uris=$3`,
      [c.client_id, c.client_name ?? null, JSON.stringify(c.redirect_uris), c.created_at]
    );
  }
  async getClient(id: string) {
    const { rows } = await this.pool.query(
      `SELECT client_id, client_name, redirect_uris, created_at FROM oauth_clients WHERE client_id=$1`,
      [id]
    );
    const r = rows[0];
    if (!r) return undefined;
    return {
      client_id: r.client_id as string,
      client_name: (r.client_name as string | null) ?? undefined,
      redirect_uris: Array.isArray(r.redirect_uris)
        ? (r.redirect_uris as string[])
        : (JSON.parse(r.redirect_uris as string) as string[]),
      created_at: Number(r.created_at),
    } as OAuthClient;
  }
  async putPending(state: string, p: PendingAuth) {
    await this.pool.query(
      `INSERT INTO oauth_pending (state, client_id, redirect_uri, code_challenge, client_state, scope, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [state, p.client_id, p.redirect_uri, p.code_challenge, p.state ?? null, p.scope ?? null, p.expiresAt]
    );
  }
  async takePending(state: string) {
    const { rows } = await this.pool.query(
      `DELETE FROM oauth_pending WHERE state=$1
       RETURNING client_id, redirect_uri, code_challenge, client_state, scope, expires_at`,
      [state]
    );
    const r = rows[0];
    if (!r || Number(r.expires_at) < now()) return undefined;
    return {
      client_id: r.client_id as string,
      redirect_uri: r.redirect_uri as string,
      code_challenge: r.code_challenge as string,
      state: (r.client_state as string | null) ?? undefined,
      scope: (r.scope as string | null) ?? undefined,
      expiresAt: Number(r.expires_at),
    } as PendingAuth;
  }
  async peekPending(state: string) {
    const { rows } = await this.pool.query(
      `SELECT client_id, redirect_uri, expires_at FROM oauth_pending WHERE state=$1`,
      [state]
    );
    const r = rows[0];
    if (!r || Number(r.expires_at) < now()) return undefined;
    return { client_id: r.client_id as string, redirect_uri: r.redirect_uri as string, expiresAt: Number(r.expires_at) } as PendingAuth;
  }
  async putCode(code: string, c: AuthCode) {
    await this.pool.query(
      `INSERT INTO oauth_codes (code, client_id, redirect_uri, code_challenge, scope, jwt, wsid, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [code, c.client_id, c.redirect_uri, c.code_challenge, c.scope ?? null, seal(c.cred.jwt), seal(c.cred.wsid), c.expiresAt]
    );
  }
  async takeCode(code: string) {
    const { rows } = await this.pool.query(
      `DELETE FROM oauth_codes WHERE code=$1
       RETURNING client_id, redirect_uri, code_challenge, scope, jwt, wsid, expires_at`,
      [code]
    );
    const r = rows[0];
    if (!r || Number(r.expires_at) < now()) return undefined;
    return {
      client_id: r.client_id as string,
      redirect_uri: r.redirect_uri as string,
      code_challenge: r.code_challenge as string,
      scope: (r.scope as string | null) ?? undefined,
      cred: { jwt: unseal(r.jwt as string), wsid: unseal(r.wsid as string | null) },
      expiresAt: Number(r.expires_at),
    } as AuthCode;
  }
  async putAccess(t: string, a: AccessToken) {
    await this.pool.query(
      `INSERT INTO oauth_access_tokens (token, jwt, wsid, jwt_hash, scope, expires_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [t, seal(a.cred.jwt), seal(a.cred.wsid), sha256hex(a.cred.jwt), a.scope ?? null, a.expiresAt]
    );
  }
  async getAccess(t: string) {
    const { rows } = await this.pool.query(
      `SELECT jwt, wsid, scope, expires_at FROM oauth_access_tokens WHERE token=$1`,
      [t]
    );
    const r = rows[0];
    if (!r) return undefined;
    if (Number(r.expires_at) < now()) {
      await this.pool.query(`DELETE FROM oauth_access_tokens WHERE token=$1`, [t]);
      return undefined;
    }
    return {
      cred: { jwt: unseal(r.jwt as string), wsid: unseal(r.wsid as string | null) },
      scope: (r.scope as string | null) ?? undefined,
      expiresAt: Number(r.expires_at),
    } as AccessToken;
  }
  async putRefresh(t: string, r: RefreshToken) {
    await this.pool.query(
      `INSERT INTO oauth_refresh_tokens (token, jwt, wsid, jwt_hash, client_id, scope, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [t, seal(r.cred.jwt), seal(r.cred.wsid), sha256hex(r.cred.jwt), r.client_id, r.scope ?? null, r.expiresAt]
    );
  }
  async takeRefresh(t: string) {
    const { rows } = await this.pool.query(
      `DELETE FROM oauth_refresh_tokens WHERE token=$1
       RETURNING jwt, wsid, client_id, scope, expires_at`,
      [t]
    );
    const r = rows[0];
    if (!r || Number(r.expires_at) < now()) return undefined;
    return {
      cred: { jwt: unseal(r.jwt as string), wsid: unseal(r.wsid as string | null) },
      client_id: r.client_id as string,
      scope: (r.scope as string | null) ?? undefined,
      expiresAt: Number(r.expires_at),
    } as RefreshToken;
  }
  async revoke(t: string) {
    await this.pool.query(`DELETE FROM oauth_access_tokens WHERE token=$1`, [t]);
    await this.pool.query(`DELETE FROM oauth_refresh_tokens WHERE token=$1`, [t]);
  }
  // jwt is sealed with a random IV, so it is matched by jwt_hash.
  // ponytail: no index on jwt_hash — a seq scan, but this only runs when a JWT dies.
  async revokeJwt(jwt: string) {
    const h = sha256hex(jwt);
    const { rows } = await this.pool.query(`DELETE FROM oauth_access_tokens WHERE jwt_hash=$1 RETURNING token`, [h]);
    await this.pool.query(`DELETE FROM oauth_refresh_tokens WHERE jwt_hash=$1`, [h]);
    return rows.map((r) => r.token as string);
  }
}

// ---- Backend selection (memoized) ------------------------------------------
const memoryStore = new MemoryStore();
let storePromise: Promise<OAuthStore> | undefined;

/** Resolve the active store ONCE: Postgres if configured + schema ready (incl. the at-rest migration), else memory. */
export function getStore(): Promise<OAuthStore> {
  if (storePromise) return storePromise;
  storePromise = (async () => {
    const pool = getPg();
    if (pool && (await ensureOAuthSchema(pool))) return new PgStore(pool);
    return memoryStore;
  })().catch((e: unknown) => {
    console.error("[oauth] store init failed, using in-memory:", (e as Error)?.message ?? e);
    return memoryStore;
  });
  return storePromise;
}

// ---- Redis cache helpers (access-token only) --------------------------------
/** Write sealed {jwt,wsid} to Redis under the token HASH with the access-token TTL. Fire-and-forget. */
function redisCachePut(redis: RedisLike, hash: string, cred: StorefrontCred): void {
  const val = seal(JSON.stringify(cred));
  redis.set(REDIS_TOKEN_PREFIX + hash, val, "PX", REDIS_TOKEN_TTL_MS).catch((e: unknown) => {
    console.error("[redis] cache put error:", (e as Error)?.message ?? e);
  });
}

/** Read {jwt,wsid} from Redis. Returns null on miss or error. */
async function redisCacheGet(redis: RedisLike, hash: string): Promise<StorefrontCred | null> {
  try {
    const raw = await redis.get(REDIS_TOKEN_PREFIX + hash);
    if (!raw) return null;
    return JSON.parse(unseal(raw)) as StorefrontCred;
  } catch {
    return null;
  }
}

/** Evict an access-token key from Redis. Fire-and-forget. */
function redisCacheDel(redis: RedisLike, hash: string): void {
  redis.del(REDIS_TOKEN_PREFIX + hash).catch((e: unknown) => {
    console.error("[redis] cache del error:", (e as Error)?.message ?? e);
  });
}

// ---- PKCE ------------------------------------------------------------------
/** base64url( SHA256(verifier) ) — the S256 transform. */
export function s256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!verifier || !challenge) return false;
  // Constant-time-ish compare on equal-length base64url strings.
  const a = s256(verifier);
  if (a.length !== challenge.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ challenge.charCodeAt(i);
  return diff === 0;
}

// ---- Dynamic Client Registration -------------------------------------------
export type RegisterRequest = { redirect_uris?: unknown; client_name?: unknown; [k: string]: unknown };

export type RegisterResult =
  | { ok: true; client: OAuthClient }
  | { ok: false; error: string; error_description: string };

export async function registerClient(body: RegisterRequest): Promise<RegisterResult> {
  const uris = Array.isArray(body?.redirect_uris)
    ? body.redirect_uris.filter((u): u is string => typeof u === "string" && isAllowedRedirect(u))
    : [];
  if (uris.length === 0) {
    return { ok: false, error: "invalid_redirect_uri", error_description: "redirect_uris must be a known MCP client callback (claude.ai, chatgpt.com, gemini, perplexity, Cursor, …) or an http loopback URI." };
  }
  const client: OAuthClient = {
    client_id: token(16),
    client_name: typeof body?.client_name === "string" ? body.client_name : undefined,
    redirect_uris: uris,
    created_at: now(),
  };
  (await getStore()).putClient(client).catch((e: unknown) => console.error("[oauth] putClient:", (e as Error)?.message ?? e));
  return { ok: true, client };
}

/**
 * Who a pending /authorize belongs to, for the consent page to display. Looked up server-side by
 * `state` so the page never shows a client the link itself claims (query params are forgeable).
 */
/** Where to send the browser back (with an error, never a code) when the callback cannot finish. */
export async function pendingReturn(state: string | null | undefined): Promise<{ redirectUri: string; state?: string } | undefined> {
  if (!state) return undefined;
  const p = await (await getStore()).peekPending(state);
  return p ? { redirectUri: p.redirect_uri, state: p.state } : undefined;
}

export async function pendingClientInfo(state: string | null | undefined): Promise<{ client_host: string; client_name?: string } | undefined> {
  if (!state) return undefined;
  const store = await getStore();
  const p = await store.peekPending(state);
  if (!p) return undefined;
  const client = await resolveClient(store, p.client_id);
  const name = client?.client_name ? [...client.client_name].slice(0, 60).join("") : undefined;
  return { client_host: new URL(p.redirect_uri).hostname, client_name: name };
}

export async function getClient(clientId: string | undefined | null): Promise<OAuthClient | undefined> {
  if (!clientId) return undefined;
  return (await getStore()).getClient(clientId);
}

// ---- Authorize: park the request, then resolve it once the user logs in ----
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// An open redirect target would let anyone register a client and phish a code for a victim's
// account, so DCR only accepts known MCP clients + loopback. Add hosts via WEBCAKE_OAUTH_REDIRECT_HOSTS.
const REDIRECT_HOSTS = new Set([
  "claude.ai",
  "claude.com",
  "chatgpt.com",
  "platform.openai.com",
  "vscode.dev",
  "insiders.vscode.dev",
  "gemini.google.com", // Gemini
  "chat.mistral.ai", // Le Chat (Mistral)
  "www.perplexity.ai", // Perplexity
  "perplexity.ai", // Perplexity
  "global.consent.azure-apim.net", // Microsoft Copilot Studio / Power Platform
  "oauth.pstmn.io", // Postman
  // Google
  "vertexaisearch.cloud.google.com", // Gemini Enterprise / Vertex AI Agent Builder
  "oauth-redirect.googleusercontent.com", // Google (Actions / OAuth redirect proxy)
  // Microsoft
  "teams.microsoft.com", // Microsoft Teams
  // Agent platforms / automation
  "manus.im", // Manus
  "cloud.dify.ai", // Dify Cloud
  "oauth.n8n.cloud", // n8n Cloud
  "zapier.com", // Zapier
  "www.make.com", // Make
  "smithery.ai", // Smithery
  "raycast.com", // Raycast
  "poe.com", // Poe
  // Agents chạy trên máy (Claude Code, Windsurf, Cline...) đi qua loopback http://127.0.0.1 / localhost
  // (LOOPBACK_HOSTS) nên không cần liệt kê ở đây. Cursor KHÔNG đi qua loopback: nó dùng deep link
  // cursor://anysphere.cursor-mcp/oauth/callback (xem ALLOWED_APP_REDIRECTS).
  ...(process.env.WEBCAKE_OAUTH_REDIRECT_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean),
]);

// Pancake — pancake.vn và mọi subdomain
const REDIRECT_HOST_SUFFIXES = ["pancake.vn"];

// Native-app deep links allowed by exact match only.
const ALLOWED_APP_REDIRECTS = new Set([
  "cursor://anysphere.cursor-mcp/oauth/callback", // Cursor
  "https://tp-solar-connect.tpsolar-mcp.workers.dev/auth/external/callback", // TP Solar Connect
]);

export function isAllowedRedirect(uri: string): boolean {
  if (ALLOWED_APP_REDIRECTS.has(uri)) return true;
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.protocol === "http:") return LOOPBACK_HOSTS.has(u.hostname);
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  return REDIRECT_HOSTS.has(host) || REDIRECT_HOST_SUFFIXES.some((s) => host === s || host.endsWith("." + s));
}

// ---- Client ID Metadata Documents -------------------------------------------
// MCP authorization (2025-11-25 on) / draft-ietf-oauth-client-id-metadata-document: a client_id that
// is an https URL IS the registration — the JSON document at that URL names the client and its
// redirect_uris. Nothing is stored and /register is not called. The redirect policy is the one of
// registered clients (isAllowedRedirect), so a document cannot open a new place to send a code to.
const CIMD_TTL = TEN_MIN;
const CIMD_FAIL_TTL = 60 * 1000; // a document that failed is not fetched again for a minute
const CIMD_MAX_BYTES = 64 * 1024;
const CIMD_MAX_CACHE = 500;
const CIMD_MAX_FETCHES = 8; // at once: /authorize is open to anyone, each new URL costs one outbound GET
const cimdCache = new Map<string, { client: OAuthClient | string; expiresAt: number }>();
const cimdInflight = new Map<string, Promise<OAuthClient | string>>();

/** A client_id that names a metadata document: a canonical https URL with a path, no credentials,
 *  no fragment. http on loopback only while the SSRF guard is off (local dev, tests). */
export function isClientIdUrl(id: string): boolean {
  if (id.length > 2048) return false;
  let u: URL;
  try {
    u = new URL(id);
  } catch {
    return false;
  }
  const local = !ssrfGuardOn() && u.protocol === "http:" && LOOPBACK_HOSTS.has(u.hostname);
  return (u.protocol === "https:" || local) && u.href === id && u.pathname !== "/" && !u.username && !u.password && !u.hash;
}

/** The client a metadata document describes, or (a string) why it is refused. */
export function clientFromDocument(url: string, doc: any): OAuthClient | string {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return "not a JSON object";
  if (doc.client_id !== url) return "client_id is not the document's own URL";
  if (typeof doc.client_name !== "string" || !doc.client_name.trim()) return "client_name is missing";
  const uris = Array.isArray(doc.redirect_uris) ? doc.redirect_uris.filter((u: unknown): u is string => typeof u === "string" && isAllowedRedirect(u)) : [];
  if (!uris.length) return "no redirect_uri of a known MCP client or loopback";
  // the document is the client's to write: keep what is cached and shown small
  return { client_id: url, client_name: [...doc.client_name.trim()].slice(0, 200).join(""), redirect_uris: uris.slice(0, 20), created_at: now() };
}

/** GET the document: public addresses only (ssrf.ts), no redirect followed, 5 s, 64 KB. */
async function fetchClientDocument(url: string): Promise<OAuthClient | string> {
  try {
    await assertPublicUrl(url);
    const res = await fetch(url, { redirect: "manual", headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (res.status !== 200 || !res.body) {
      await res.body?.cancel();
      return `HTTP ${res.status}`;
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > CIMD_MAX_BYTES) {
        await reader.cancel();
        return `larger than ${CIMD_MAX_BYTES} bytes`;
      }
      chunks.push(value);
    }
    let doc: unknown;
    try {
      doc = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return "not valid JSON"; // never the parser's message: it quotes the body
    }
    return clientFromDocument(url, doc);
  } catch (e) {
    return (e as Error)?.message ?? String(e);
  }
}

/** The client for a client_id: a registered one, or the one its metadata document describes.
 *  Why a document was refused goes to the server log only — the reason can name what an internal
 *  host answered, and /authorize is open to anyone. Because it is open, a flood of made-up URLs must
 *  not shut a real client out: one fetch per id at a time, a document that worked keeps working
 *  while it cannot be fetched again (no free slot, or a failed refetch), and failures never push a
 *  working document out of the cache. */
async function resolveClient(store: OAuthStore, id: string): Promise<OAuthClient | undefined> {
  if (!isClientIdUrl(id)) return store.getClient(id);
  const hit = cimdCache.get(id);
  if (hit && hit.expiresAt > now()) return typeof hit.client === "string" ? undefined : hit.client;
  const stale = hit && typeof hit.client !== "string" ? hit.client : undefined;
  let fetching = cimdInflight.get(id);
  if (!fetching) {
    if (cimdInflight.size >= CIMD_MAX_FETCHES) return stale;
    fetching = fetchClientDocument(id).finally(() => cimdInflight.delete(id));
    cimdInflight.set(id, fetching);
  }
  const client = await fetching;
  if (typeof client === "string") {
    console.error(`[oauth] client metadata document ${JSON.stringify(id)} refused: ${client}`);
    if (stale) return stale;
  }
  if (cimdCache.size >= CIMD_MAX_CACHE) {
    for (const [k, v] of cimdCache) if (typeof v.client === "string" || v.expiresAt <= now()) cimdCache.delete(k);
    // ponytail: still full of live documents → the oldest goes (it is fetched again when next used);
    // in memory per instance — an LRU / Redis if that many metadata-document clients ever connect.
    while (cimdCache.size >= CIMD_MAX_CACHE) cimdCache.delete(cimdCache.keys().next().value!);
  }
  cimdCache.delete(id); // re-insert at the end: the Map's order is the eviction order
  cimdCache.set(id, { client, expiresAt: now() + (typeof client === "string" ? CIMD_FAIL_TTL : CIMD_TTL) });
  return typeof client === "string" ? undefined : client;
}

/** Does `uri` match a redirect_uri of `client`? Exact — except that a metadata-document client's
 *  loopback redirect matches on any port: a native app picks its port at run time (RFC 8252 §7.3)
 *  and its document cannot list them all. Registered clients stay exact. */
function redirectMatches(client: OAuthClient, uri: string): boolean {
  if (client.redirect_uris.includes(uri)) return true;
  if (!isClientIdUrl(client.client_id)) return false;
  const loopback = (s: string) => {
    try {
      const u = new URL(s);
      return u.protocol === "http:" && LOOPBACK_HOSTS.has(u.hostname) ? `${u.hostname}${u.pathname}${u.search}` : undefined;
    } catch {
      return undefined;
    }
  };
  const want = loopback(uri);
  return want !== undefined && client.redirect_uris.some((r) => loopback(r) === want);
}

/** Cookie set at /authorize and required at the callback: ties a pending request to the browser that started it. */
export function pendingCookieName(internalState: string): string {
  return `wc_oauth_${s256(internalState).slice(0, 16)}`;
}

export type StartAuthorizeParams = {
  client_id?: string | null;
  redirect_uri?: string | null;
  response_type?: string | null;
  code_challenge?: string | null;
  code_challenge_method?: string | null;
  state?: string | null;
  scope?: string | null;
};

export type StartAuthorizeResult =
  | { ok: true; internalState: string; client: OAuthClient }
  | { ok: false; error: string; error_description: string; redirectable: boolean };

export async function startAuthorize(p: StartAuthorizeParams): Promise<StartAuthorizeResult> {
  const store = await getStore();
  const client = p.client_id ? await resolveClient(store, p.client_id) : undefined;
  if (!client) {
    return {
      ok: false,
      error: "invalid_client",
      error_description:
        "Unknown client_id. Register via /register, or use the https URL of a client metadata document as client_id (JSON under 64 KB, served directly, with client_id equal to that URL, client_name, and a redirect_uri of a known MCP client or loopback).",
      redirectable: false,
    };
  }
  if (!p.redirect_uri || !isAllowedRedirect(p.redirect_uri) || !redirectMatches(client, p.redirect_uri)) {
    return { ok: false, error: "invalid_request", error_description: "redirect_uri does not match a registered URI.", redirectable: false };
  }
  if (p.response_type !== "code") {
    return { ok: false, error: "unsupported_response_type", error_description: "Only response_type=code is supported.", redirectable: true };
  }
  if (!p.code_challenge || (p.code_challenge_method ?? "").toUpperCase() !== "S256") {
    return { ok: false, error: "invalid_request", error_description: "PKCE with code_challenge_method=S256 is required.", redirectable: true };
  }
  const internalState = token(24);
  await store.putPending(internalState, {
    client_id: client.client_id,
    redirect_uri: p.redirect_uri,
    code_challenge: p.code_challenge,
    state: p.state ?? undefined,
    scope: p.scope ?? undefined,
    expiresAt: now() + PENDING_TTL,
  });
  return { ok: true, internalState, client };
}

export type CompleteAuthorizeResult =
  | { ok: true; redirectUri: string; code: string; state?: string }
  | { ok: false; error: string; error_description: string };

/**
 * The consent page (/mcp-storefront) bounced back with the user's jwt + wsid and our
 * internalState. Mint a one-time authorization code bound to that credential pair.
 */
export async function completeAuthorize(
  internalState: string | undefined | null,
  jwt: string | undefined | null,
  wsid: string | undefined | null
): Promise<CompleteAuthorizeResult> {
  const store = await getStore();
  const p = internalState ? await store.takePending(internalState) : undefined;
  if (!p) {
    return { ok: false, error: "invalid_request", error_description: "Authorization session expired or unknown — restart the connection." };
  }
  if (!jwt) {
    return { ok: false, error: "access_denied", error_description: "No WebCake token returned from login." };
  }
  // The backend takes the session from the JWT's session_id claim, else from x-session-id.
  // A token with neither (admin token, wsid cookie gone) 401s on every call — fail here.
  if (!wsid && !jwtHasSession(jwt)) {
    return { ok: false, error: "access_denied", error_description: "WebCake session (wsid) missing — log in to WebCake again, then Connect." };
  }
  const code = token(32);
  await store.putCode(sha256hex(code), {
    client_id: p.client_id,
    redirect_uri: p.redirect_uri,
    code_challenge: p.code_challenge,
    scope: p.scope,
    cred: { jwt, wsid: wsid ?? "" },
    expiresAt: now() + CODE_TTL,
  });
  return { ok: true, redirectUri: p.redirect_uri, code, state: p.state };
}

// ---- Dead WebCake sessions ---------------------------------------------------
// The OAuth tokens outlive the WebCake JWT they wrap. Once that JWT is expired (or the
// backend rejected it), refreshing would just re-issue the dead JWT; refusing it makes the
// client restart the full flow, i.e. open the Connect page again.
// Shared across instances: markJwtDead revokes every OAuth token wrapping the JWT in the
// store (Postgres = source of truth) and flags it in Redis for raw ?token= callers.
// Only a sha256 of the JWT is kept, never the token itself.
const DEAD_PREFIX = "wc:sf:deadjwt:";
const DEAD_MAX_TTL = 30 * 24 * 60 * 60 * 1000;
const deadLocal = new Map<string, number>(); // hash → expiresAt (ms)

const jwtHash = sha256hex;

export function jwtHasSession(jwt: string): boolean {
  try {
    return !!JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).session_id;
  } catch { return false; }
}

function deadTtl(jwt: string): number {
  try {
    const exp = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).exp;
    if (typeof exp === "number") return Math.min(Math.max(exp * 1000 - now(), 60_000), DEAD_MAX_TTL);
  } catch { /* opaque token */ }
  return DEAD_MAX_TTL;
}

function rememberDeadLocally(hash: string, ttl: number): void {
  if (deadLocal.size > 10_000) for (const [k, exp] of deadLocal) if (exp < now()) deadLocal.delete(k);
  if (deadLocal.size > 10_000) deadLocal.delete(deadLocal.keys().next().value!); // still full: drop oldest
  deadLocal.set(hash, now() + ttl);
}

/** Expired, or already marked dead here — no I/O. */
function isDeadLocally(jwt: string): boolean {
  if (jwtExpired(jwt)) return true;
  const exp = deadLocal.get(jwtHash(jwt));
  return exp !== undefined && exp >= now();
}

/** The backend rejected this JWT: make every instance treat it as dead. Never throws. */
export async function markJwtDead(jwt: string | undefined | null): Promise<void> {
  if (!jwt) return;
  const hash = jwtHash(jwt);
  const ttl = deadTtl(jwt);
  rememberDeadLocally(hash, ttl);
  const redis = getRedis();
  try {
    if (redis) await redis.set(DEAD_PREFIX + hash, "1", "PX", ttl);
    const dropped = await (await getStore()).revokeJwt(jwt);
    if (redis) for (const t of dropped) redisCacheDel(redis, t);
  } catch (e) {
    console.error("[oauth] markJwtDead:", (e as Error)?.message ?? e);
  }
}

/** True when the JWT is expired or any instance marked it dead. */
export async function isDeadJwt(jwt: string | undefined | null): Promise<boolean> {
  if (!jwt) return false;
  if (isDeadLocally(jwt)) return true;
  const redis = getRedis();
  if (!redis) return false;
  const hash = jwtHash(jwt);
  const hit = await redis.get(DEAD_PREFIX + hash).catch(() => null);
  if (hit) rememberDeadLocally(hash, deadTtl(jwt));
  return !!hit;
}

// ---- Token endpoint --------------------------------------------------------
export type TokenParams = {
  grant_type?: string | null;
  code?: string | null;
  redirect_uri?: string | null;
  client_id?: string | null;
  code_verifier?: string | null;
  refresh_token?: string | null;
};

export type TokenSuccess = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope?: string;
};
export type TokenResult =
  | { ok: true; body: TokenSuccess }
  | { ok: false; status: number; error: string; error_description: string };

async function issueTokens(
  store: OAuthStore,
  cred: StorefrontCred,
  client_id: string,
  scope: string | undefined
): Promise<TokenSuccess> {
  const access = token(32);
  const refresh = token(32);
  const accessHash = sha256hex(access);
  await store.putAccess(accessHash, { cred, scope, expiresAt: now() + ACCESS_TTL });
  await store.putRefresh(sha256hex(refresh), { cred, client_id, scope, expiresAt: now() + REFRESH_TTL });
  // Warm the Redis cache immediately after issuing so the first /mcp request is a cache hit.
  const redis = getRedis();
  if (redis) redisCachePut(redis, accessHash, cred);
  return { access_token: access, token_type: "Bearer", expires_in: Math.floor(ACCESS_TTL / 1000), refresh_token: refresh, scope };
}

export async function exchangeToken(p: TokenParams): Promise<TokenResult> {
  const store = await getStore();
  if (p.grant_type === "authorization_code") {
    const c = p.code ? await store.takeCode(sha256hex(p.code)) : undefined;
    if (!c) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "Unknown or expired authorization code." };
    }
    if (c.client_id !== p.client_id) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "client_id does not match the authorization code." };
    }
    if (c.redirect_uri !== p.redirect_uri) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "redirect_uri does not match the authorization request." };
    }
    if (!p.code_verifier || !verifyPkce(p.code_verifier, c.code_challenge)) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "PKCE verification failed." };
    }
    return { ok: true, body: await issueTokens(store, c.cred, c.client_id, c.scope) };
  }
  if (p.grant_type === "refresh_token") {
    const r = p.refresh_token ? await store.takeRefresh(sha256hex(p.refresh_token)) : undefined;
    if (!r) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "Unknown or expired refresh token." };
    }
    // A refresh token is bound to the client it was issued to (RFC 6749 §6); it is already spent here.
    if (r.client_id !== p.client_id) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "client_id does not match the refresh token." };
    }
    if (await isDeadJwt(r.cred.jwt)) {
      return { ok: false, status: 400, error: "invalid_grant", error_description: "WebCake session expired — sign in again (Connect)." };
    }
    return { ok: true, body: await issueTokens(store, r.cred, r.client_id, r.scope) };
  }
  return { ok: false, status: 400, error: "unsupported_grant_type", error_description: "grant_type must be authorization_code or refresh_token." };
}

// ---- Resource-server side: resolve a Bearer access token to the cred pair --
/**
 * Returns the { jwt, wsid } for a valid, unexpired access token, else undefined.
 *
 * Hot path — hit on every /mcp request. Resolution order:
 *   1. Redis cache (sub-millisecond, no Postgres round-trip)
 *   2. Postgres / in-memory store (source of truth, backfills Redis on hit)
 */
export async function resolveAccessToken(accessToken: string | undefined | null): Promise<StorefrontCred | undefined> {
  if (!accessToken) return undefined;
  const hash = sha256hex(accessToken);

  // 1. Try Redis cache first.
  const redis = getRedis();
  if (redis) {
    const cached = await redisCacheGet(redis, hash);
    if (cached) return isDeadLocally(cached.jwt) ? undefined : cached;
  }

  // 2. Fall through to the store (Postgres or memory).
  const a = await (await getStore()).getAccess(hash);
  if (!a || isDeadLocally(a.cred.jwt)) return undefined;

  // Backfill the Redis cache for next time.
  if (redis) redisCachePut(redis, hash, a.cred);
  return a.cred;
}

/** Revoke an access or refresh token (best-effort; for /revoke). */
export async function revokeToken(t: string | undefined | null): Promise<void> {
  if (!t) return;
  const hash = sha256hex(t);
  // Evict from Redis cache before hitting the store so the slot is gone immediately.
  const redis = getRedis();
  if (redis) redisCacheDel(redis, hash);
  await (await getStore()).revoke(hash);
}

// ---- Metadata documents (RFC 8414 / RFC 9728) ------------------------------
export function authServerMetadata(issuer: string): Record<string, unknown> {
  return {
    issuer,
    authorization_endpoint: `${issuer}/authorize`,
    token_endpoint: `${issuer}/token`,
    registration_endpoint: `${issuer}/register`,
    client_id_metadata_document_supported: true, // a client_id may be the https URL of its metadata document
    revocation_endpoint: `${issuer}/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["storefront:read", "storefront:write"],
  };
}

export function protectedResourceMetadata(resource: string, issuer: string): Record<string, unknown> {
  return {
    resource,
    authorization_servers: [issuer],
    scopes_supported: ["storefront:read", "storefront:write"],
    bearer_methods_supported: ["header"],
  };
}
