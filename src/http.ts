// Remote MCP over Streamable-HTTP. Each client session carries its own credentials,
// supplied per-request via headers (x-webcake-jwt / x-webcake-site-id / x-webcake-env)
// or query params (?jwt=&site_id=&env=) for clients that can't set custom headers.
// The API host is never caller-chosen: it receives the user's JWT.
//
// Also serves: a marketing landing page at /, /privacy, /terms, /favicon.ico,
// /favicon.svg, /health, and a full OAuth 2.1 flow so the claude.ai connector can
// authenticate. See src/auth/oauth-server.ts for the OAuth AS implementation.
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { serveGuideAsset } from "./guide-video.js";
import { createHash, randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { createServer } from "./server.js";
import type { WebcakeCmsApi } from "./api.js";
import { runWithConfigScope, type ConfigScope } from "./db.js";
import { accountOf, loadPrefs, savePref } from "./persistence/prefs.js";
import { makeApi, resolveEnv, ENVIRONMENTS, DEFAULT_ENV } from "./config.js";
import { handleApproval } from "./approval.js";
import { landingHtml, faviconSvg, ogImageSvg, normalizeLang, ICON_PNG, OG_PNG } from "./web-guide.js";
import { privacyHtml, termsHtml } from "./legal.js";
import { enableSsrfGuard } from "./ssrf.js";
import {
  registerClient,
  startAuthorize,
  completeAuthorize,
  exchangeToken,
  resolveAccessToken,
  revokeToken,
  isDeadJwt,
  markJwtDead,
  pendingCookieName,
  pendingClientInfo,
  pendingReturn,
  PENDING_TTL,
  authServerMetadata,
  protectedResourceMetadata,
  getStore,
  type TokenParams,
  type RegisterRequest,
} from "./auth/oauth-server.js";
import { tokenKey } from "./auth/token-crypto.js";

const MCP_PATH = "/mcp";

// OAuth 2.1 endpoints.
const WELL_KNOWN_PR = "/.well-known/oauth-protected-resource";
const WELL_KNOWN_AS = "/.well-known/oauth-authorization-server";
const OAUTH_REGISTER = "/register";
const OAUTH_AUTHORIZE = "/authorize";
const OAUTH_CALLBACK = "/oauth/callback";
const OAUTH_CLIENT_INFO = "/oauth/client-info"; // consent page: who is asking, by state
const OAUTH_TOKEN = "/token";
const OAUTH_REVOKE = "/revoke";

// Body caps: a page source fits in 20 MB (nginx client_max_body_size matches); OAuth forms are tiny.
const MCP_BODY_MAX = 20 * 1024 * 1024;
const OAUTH_BODY_MAX = 64 * 1024;

// Hosted sessions: an idle one is closed after 30 min, and at most 1000 live at once.
const SESSION_IDLE_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 1000;
const MAX_SESSIONS_PER_CRED = 20; // one credential can't crowd everyone else out

// OAuth enforcement is ON by default: a request with NO credential gets a
// 401 + WWW-Authenticate so Claude/ChatGPT kick off the OAuth flow.
// Opt out with WEBCAKE_OAUTH=0 (or false/no/off).
const OAUTH_ENFORCED = !/^(0|false|no|off)$/i.test(process.env.WEBCAKE_OAUTH ?? "");

// Social/search crawlers fetch the root with Accept: */* but should still get HTML.
const BOT_UA =
  /facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|slack-imgproxy|telegrambot|whatsapp|discordbot|pinterest|redditbot|googlebot|bingbot|applebot|yandexbot|baiduspider|embedly|quora link preview|outbrain|vkshare|w3c_validator|skypeuripreview|zalo/i;

const QUERY_TO_HEADER: Record<string, string> = {
  jwt: "x-webcake-jwt",
  token: "x-webcake-jwt",
  site_id: "x-webcake-site-id",
  session_id: "x-webcake-session-id",
  wsid: "x-webcake-session-id",
  env: "x-webcake-env",
  tools: "x-webcake-tools",
  confirm_mode: "x-webcake-confirm-mode",
};

function header(req: IncomingMessage, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
}

function setHeader(req: IncomingMessage, name: string, value: string): void {
  req.headers[name] = value;
  req.rawHeaders.push(name, value);
}

/** Copy recognised query params onto request headers so downstream reads are uniform. */
function applyQueryAuth(req: IncomingMessage): void {
  const q = (req.url ?? "").indexOf("?");
  if (q === -1) return;
  const params = new URLSearchParams((req.url ?? "").slice(q + 1));
  for (const [param, head] of Object.entries(QUERY_TO_HEADER)) {
    const value = params.get(param);
    if (value && req.headers[head] == null) {
      req.headers[head] = value;
      req.rawHeaders.push(head, value);
    }
  }
}

// __Host- (https only) stops a sibling subdomain from planting the cookie for a known state.
function pendingCookie(issuer: string, state: string) {
  const https = issuer.startsWith("https:");
  return {
    name: `${https ? "__Host-" : ""}${pendingCookieName(state)}`,
    attrs: `; HttpOnly; SameSite=Lax${https ? "; Path=/; Secure" : `; Path=${OAUTH_CALLBACK}`}`,
  };
}

function apiFromRequest(req: IncomingMessage) {
  return makeApi({
    token: header(req, "x-webcake-jwt"),
    siteId: header(req, "x-webcake-site-id"),
    sessionId: header(req, "x-webcake-session-id"),
    // `local` points at this server's own loopback — only when the server itself runs local.
    env: /^local$/i.test(header(req, "x-webcake-env") ?? "") && !/^local$/i.test(process.env.WEBCAKE_ENV ?? "") ? undefined : header(req, "x-webcake-env"),
  });
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const raw = await readRawBody(req, MCP_BODY_MAX);
  return raw ? JSON.parse(raw) : undefined;
}

const tooLarge = () => Object.assign(new Error("Request body too large."), { status: 413 });

async function readRawBody(req: IncomingMessage, max = OAUTH_BODY_MAX): Promise<string> {
  if (Number(req.headers["content-length"]) > max) throw tooLarge();
  const chunks: Buffer[] = [];
  let size = 0;
  // destroyOnReturn:false keeps the socket open so the 413 still reaches the client.
  for await (const c of req.iterator({ destroyOnReturn: false })) {
    size += (c as Buffer).length;
    if (size > max) throw tooLarge();
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

/** 413 for an over-cap body; the rest of it is never read, so the connection is closed. */
function sendTooLarge(res: ServerResponse): void {
  res.writeHead(413, { "content-type": "application/json", connection: "close" });
  res.end(JSON.stringify({ error: "payload_too_large", error_description: "Request body too large." }));
}

function parseBodyParams(raw: string, contentType: string): Record<string, string> {
  if (!raw) return {};
  if (contentType.includes("application/json")) {
    try {
      const o = JSON.parse(raw);
      return o && typeof o === "object" ? (o as Record<string, string>) : {};
    } catch { return {}; }
  }
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(raw)) out[k] = v;
  return out;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function rpcError(res: ServerResponse, status: number, message: string): void {
  sendJson(res, status, { jsonrpc: "2.0", error: { code: -32000, message }, id: null });
}

function oauthError(res: ServerResponse, status: number, error: string, description: string): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify({ error, error_description: description }));
}

function htmlError(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta charset="utf-8"><body style="font-family:system-ui;padding:40px;max-width:520px;margin:auto"><h2>WebCake Storefront MCP</h2><p>${message}</p></body>`);
}

// Fragment callback: the consent page may return token/wsid/state in the URL #fragment, which
// never reaches a server, proxy log or Referer. This static page (nothing in it comes from the
// request) lifts them into a same-origin POST, so the SameSite=Lax pending cookie rides along.
// No form-action in the CSP: it would also block the POST's 302 back to the AI client.
const FRAGMENT_SCRIPT = `var h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search),f=document.forms[0];["token","wsid","state"].forEach(function(k){f.elements[k].value=h.get(k)||q.get(k)||""});history.replaceState(null,"",location.pathname);f.submit();`;
const FRAGMENT_CSP = `default-src 'none'; script-src 'sha256-${createHash("sha256").update(FRAGMENT_SCRIPT).digest("base64")}'; base-uri 'none'; frame-ancestors 'none'`;
const FRAGMENT_HTML = `<!doctype html><meta charset="utf-8"><title>Connecting…</title><p>Connecting to WebCake…</p><form method="post" action="${OAUTH_CALLBACK}"><input type="hidden" name="token"><input type="hidden" name="wsid"><input type="hidden" name="state"></form><script>${FRAGMENT_SCRIPT}</script><noscript>Enable JavaScript to finish connecting.</noscript>`;

/** The public origin of this server, honouring reverse-proxy headers. */
function publicBase(req: IncomingMessage): string {
  const fwdHost = req.headers["x-forwarded-host"];
  const host = (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost) || req.headers.host || "localhost";
  const fwdProto = req.headers["x-forwarded-proto"];
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  const proto = (Array.isArray(fwdProto) ? fwdProto[0] : fwdProto)?.split(",")[0] || (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}

/** The storefront consent page URL — /mcp-storefront on the builder app. */
function storefrontConsentUrl(): string {
  const preset = resolveEnv(process.env.WEBCAKE_ENV) ?? ENVIRONMENTS[DEFAULT_ENV];
  const appUrl = (process.env.WEBCAKE_APP_URL || preset.appUrl).replace(/\/$/, "");
  return `${appUrl}/mcp-storefront`;
}

/** Extract the Bearer token from the Authorization header, if any. */
function bearerFrom(req: IncomingMessage): string | undefined {
  const auth = req.headers["authorization"];
  const v = Array.isArray(auth) ? auth[0] : auth;
  if (!v || !/^Bearer\s+/i.test(v)) return undefined;
  return v.replace(/^Bearer\s+/i, "").trim() || undefined;
}

/** 401 + WWW-Authenticate: the client (re)opens the Connect page by itself. */
function sendUnauthorized(req: IncomingMessage, res: ServerResponse, why: string): void {
  res.writeHead(401, {
    "www-authenticate": `Bearer error="invalid_token", resource_metadata="${publicBase(req)}${WELL_KNOWN_PR}"`,
    "content-type": "application/json",
  });
  res.end(JSON.stringify({ error: "invalid_token", error_description: why }));
}

/** /@me for the request's credential: ok, rejected (the backend says the token is invalid) or
 *  unknown (timeout, 5xx, network). The probe has no onAuthExpired, so it never opens a login. */
async function checkToken(req: IncomingMessage): Promise<"ok" | "rejected" | "unknown"> {
  try {
    await apiFromRequest(req).getMe();
    return "ok";
  } catch (e: any) {
    return e?.status === 401 || /^API 401\b/.test(String(e?.message)) ? "rejected" : "unknown";
  }
}

/**
 * Handle every OAuth 2.1 endpoint. Returns true when the request was handled.
 *
 * KEY ADAPTATION vs. landing-mcp: the credential is a PAIR { jwt, wsid }.
 * The /oauth/callback receives both `token` (jwt) and `wsid` from the consent
 * page redirect_uri. Both are stored and later injected as x-webcake-jwt AND
 * x-webcake-session-id headers onto /mcp requests.
 */
async function handleOAuth(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  const issuer = publicBase(req);

  // ---- Metadata ----
  if (req.method === "GET" && path === WELL_KNOWN_PR) {
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(protectedResourceMetadata(`${issuer}${MCP_PATH}`, issuer)));
    return true;
  }
  if (req.method === "GET" && path === WELL_KNOWN_AS) {
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(authServerMetadata(issuer)));
    return true;
  }

  // ---- Dynamic Client Registration ----
  if (path === OAUTH_REGISTER) {
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST,OPTIONS" });
      res.end();
      return true;
    }
    if (req.method !== "POST") { oauthError(res, 405, "invalid_request", "Use POST."); return true; }
    const raw = await readRawBody(req);
    const body = parseBodyParams(raw, String(req.headers["content-type"] ?? "")) as RegisterRequest;
    const result = await registerClient(body);
    if (!result.ok) { oauthError(res, 400, result.error, result.error_description); return true; }
    res.writeHead(201, { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-store" });
    res.end(JSON.stringify({
      client_id: result.client.client_id,
      client_id_issued_at: Math.floor(result.client.created_at / 1000),
      redirect_uris: result.client.redirect_uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }));
    return true;
  }

  // ---- Authorize: validate + redirect to storefront consent page ----
  if (req.method === "GET" && path === OAUTH_AUTHORIZE) {
    const sp = new URL(req.url ?? "/", "http://x").searchParams;
    const result = await startAuthorize({
      client_id: sp.get("client_id"),
      redirect_uri: sp.get("redirect_uri"),
      response_type: sp.get("response_type"),
      code_challenge: sp.get("code_challenge"),
      code_challenge_method: sp.get("code_challenge_method"),
      state: sp.get("state"),
      scope: sp.get("scope"),
    });
    if (!result.ok) {
      if (result.redirectable) {
        const r = new URL(sp.get("redirect_uri")!);
        r.searchParams.set("error", result.error);
        r.searchParams.set("error_description", result.error_description);
        const st = sp.get("state");
        if (st) r.searchParams.set("state", st);
        res.writeHead(302, { location: r.toString() });
        res.end();
        return true;
      }
      htmlError(res, 400, result.error_description);
      return true;
    }
    // Build the consent URL: /mcp-storefront?redirect_uri=<callback>&state=<internalState>
    // The SPA will redirect back to callback with the token, wsid and state (#fragment or ?query).
    // The consent page asks OAUTH_CLIENT_INFO who is connecting (by state), never trusting its own URL.
    const consent = new URL(storefrontConsentUrl());
    consent.searchParams.set("redirect_uri", `${issuer}${OAUTH_CALLBACK}`);
    consent.searchParams.set("state", result.internalState);
    const c = pendingCookie(issuer, result.internalState);
    res.writeHead(302, { location: consent.toString(), "set-cookie": `${c.name}=1; Max-Age=${PENDING_TTL / 1000}${c.attrs}` });
    res.end();
    return true;
  }

  // ---- Callback: SPA sent back token (jwt) + wsid + state ----
  // GET ?token=&wsid=&state= (kept for old consent pages), or POST of the same fields from
  // FRAGMENT_HTML, served for a GET that carries no token.
  // ---- Consent page: which client is this pending request for (looked up by state) ----
  if (path === OAUTH_CLIENT_INFO) {
    const cors = { "access-control-allow-origin": "*", "cache-control": "no-store" };
    if (req.method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET" }); res.end(); return true; }
    const info = req.method === "GET" ? await pendingClientInfo(new URL(req.url ?? "/", "http://x").searchParams.get("state")) : undefined;
    res.writeHead(info ? 200 : 404, { "content-type": "application/json", ...cors });
    res.end(JSON.stringify(info ?? { error: "unknown_state" }));
    return true;
  }

  if (path === OAUTH_CALLBACK && (req.method === "GET" || req.method === "POST")) {
    const sp = req.method === "POST" ? new URLSearchParams(await readRawBody(req)) : new URL(req.url ?? "/", "http://x").searchParams;
    if (req.method === "GET" && !sp.get("token") && !sp.get("jwt")) {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
        "content-security-policy": FRAGMENT_CSP,
      });
      res.end(FRAGMENT_HTML);
      return true;
    }
    // Accept both 'token' and 'jwt' from the SPA (login.ts uses both aliases).
    const jwt = sp.get("token") || sp.get("jwt");
    const wsid = sp.get("wsid") || sp.get("session_id") || "";
    // Only the browser that opened /authorize may complete it — otherwise a link carrying
    // someone else's state binds the victim's login to the attacker's client.
    const state = sp.get("state");
    const cookies = String(req.headers.cookie ?? "").split(/;\s*/);
    const c = state ? pendingCookie(issuer, state) : undefined;
    if (!c || !cookies.includes(`${c.name}=1`)) {
      // Cookie expired / other tab or browser: hand the AI app an error (never a code) so it can
      // offer Connect again, instead of stranding the user here.
      const back = await pendingReturn(state);
      if (back) {
        const r = new URL(back.redirectUri);
        r.searchParams.set("error", "invalid_request");
        r.searchParams.set("error_description", "This connection expired or was opened in another browser. Please connect again.");
        if (back.state) r.searchParams.set("state", back.state);
        res.writeHead(302, { location: r.toString(), "referrer-policy": "no-referrer" });
        res.end();
        return true;
      }
      htmlError(res, 400, "This connection was not started in this browser — restart it from your AI app.");
      return true;
    }
    const done = await completeAuthorize(state, jwt, wsid);
    if (!done.ok) { htmlError(res, 400, done.error_description); return true; }
    const r = new URL(done.redirectUri);
    r.searchParams.set("code", done.code);
    if (done.state) r.searchParams.set("state", done.state);
    res.writeHead(302, { location: r.toString(), "set-cookie": `${c.name}=; Max-Age=0${c.attrs}` });
    res.end();
    return true;
  }

  // ---- Token ----
  if (path === OAUTH_TOKEN) {
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST,OPTIONS" });
      res.end();
      return true;
    }
    if (req.method !== "POST") { oauthError(res, 405, "invalid_request", "Use POST."); return true; }
    const raw = await readRawBody(req);
    const body = parseBodyParams(raw, String(req.headers["content-type"] ?? "")) as TokenParams;
    const result = await exchangeToken(body);
    if (!result.ok) { oauthError(res, result.status, result.error, result.error_description); return true; }
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-store" });
    res.end(JSON.stringify(result.body));
    return true;
  }

  // ---- Revoke ----
  if (path === OAUTH_REVOKE) {
    if (req.method !== "POST") { oauthError(res, 405, "invalid_request", "Use POST."); return true; }
    const raw = await readRawBody(req);
    const body = parseBodyParams(raw, String(req.headers["content-type"] ?? ""));
    revokeToken(body.token);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end("{}");
    return true;
  }

  return false;
}

export async function startHttpServer(port: number): Promise<void> {
  // Hosted: caller-supplied URLs may only reach public addresses — except a dev server run with
  // WEBCAKE_ENV=local, whose backend and previews live on localhost (demo.localhost).
  if (!/^local$/i.test(process.env.WEBCAKE_ENV ?? "")) enableSsrfGuard();
  // A malformed WEBCAKE_TOKEN_KEY throws here, before listening; a missing one warns once.
  tokenKey();
  // Start the OAuth store's at-rest migration now (requests await the same promise), without
  // holding up listen() if Postgres is slow.
  void getStore();
  // account = the one /@me confirmed at initialize (undefined when it could not be confirmed);
  // cred = sha256 of the session's JWT; inflight = open requests (an SSE stream counts until it closes).
  type Session = {
    transport: StreamableHTTPServerTransport; api: WebcakeCmsApi; scope: ConfigScope; seen: number;
    account?: string; cred: string; inflight: number;
  };
  const credOf = (jwt: string | undefined) => createHash("sha256").update(jwt ?? "").digest("hex");
  const track = (s: Session, res: ServerResponse) => {
    s.inflight++;
    res.once("close", () => s.inflight--);
  };
  // Kept in least-recently-used order (a touch re-inserts), so the oldest idle one is first.
  const sessions = new Map<string, Session>();
  const evict = (id: string, s: Session) => {
    sessions.delete(id);
    void s.transport.close().catch(() => undefined);
  };
  /** Room for one more session of `cred`: evict its own oldest idle one at its cap, then the
   *  oldest idle one overall at the global cap. A session with a request in flight is never
   *  evicted; false = no room. */
  const makeRoom = (cred: string): boolean => {
    const oldestIdle = (pred: (s: Session) => boolean) => [...sessions].find(([, s]) => s.inflight === 0 && pred(s));
    if ([...sessions.values()].filter((s) => s.cred === cred).length >= MAX_SESSIONS_PER_CRED) {
      const v = oldestIdle((s) => s.cred === cred);
      if (!v) return false;
      evict(...v);
    }
    if (sessions.size >= MAX_SESSIONS) {
      const v = oldestIdle(() => true);
      if (!v) return false;
      evict(...v);
    }
    return true;
  };
  setInterval(() => {
    for (const [id, s] of sessions) {
      if (Date.now() - s.seen < SESSION_IDLE_MS) break;
      if (s.inflight === 0) evict(id, s);
    }
  }, 60_000).unref();

  const httpServer = createHttpServer(async (req, res) => {
    const path = (req.url ?? "").split("?")[0];
    // HSTS (RFC 6797) on every https response: the host is never to be reached over plain http.
    if (publicBase(req).startsWith("https://")) res.setHeader("strict-transport-security", "max-age=31536000; includeSubDomains");
    if (serveGuideAsset(req, res, path)) return;

    // ---- Favicon / brand icon ----
    // Google s2 (what the claude.ai connector list uses) skips SVG favicons and shows a
    // globe, so /favicon.ico and friends serve the raster src/icon.png (→ dist/icon.png).
    if ((req.method === "GET" || req.method === "HEAD") && ["/favicon.ico", "/favicon.png", "/icon.png", "/apple-touch-icon.png"].includes(path)) {
      res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=86400" });
      res.end(ICON_PNG);
      return;
    }
    if (req.method === "GET" && path === "/favicon.svg") {
      res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" });
      res.end(faviconSvg());
      return;
    }

    // ---- OG social card ----
    if (req.method === "GET" && path === "/og.png") {
      if (OG_PNG) {
        res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=86400" });
        res.end(OG_PNG);
      } else {
        res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" });
        res.end(ogImageSvg());
      }
      return;
    }
    if (req.method === "GET" && path === "/og.svg") {
      res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" });
      res.end(ogImageSvg());
      return;
    }

    // ---- Legal pages ----
    if (req.method === "GET" && (path === "/privacy" || path === "/privacy-policy")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" });
      res.end(privacyHtml());
      return;
    }
    if (req.method === "GET" && (path === "/terms" || path === "/tos")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" });
      res.end(termsHtml());
      return;
    }

    // ---- Health + landing page ----
    if (req.method === "GET" && (path === "/" || path === "/health")) {
      if (path === "/" ) {
        const accept = String(req.headers["accept"] ?? "");
        const ua = String(req.headers["user-agent"] ?? "");
        if (accept.includes("text/html") || BOT_UA.test(ua)) {
          const lang = normalizeLang(new URL(req.url ?? "/", "http://x").searchParams.get("lang"));
          res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
          res.end(landingHtml(publicBase(req), lang));
          return;
        }
      }
      sendJson(res, 200, { ok: true, server: "webcake-storefront", transport: "streamable-http", endpoint: MCP_PATH });
      return;
    }

    // ---- Approval page: the user's own OK for a gated write (approval.ts) ----
    try {
      if (await handleApproval(req, res, path)) return;
    } catch {
      if (!res.headersSent) res.writeHead(500).end();
      return;
    }

    // ---- OAuth 2.1 endpoints (always served) ----
    try {
      if (await handleOAuth(req, res, path)) return;
    } catch (e) {
      if (!res.headersSent) (e as any)?.status === 413 ? sendTooLarge(res) : oauthError(res, 500, "server_error", "Internal error.");
      return;
    }

    // ---- 404 for anything other than /mcp ----
    if (path !== MCP_PATH) {
      rpcError(res, 404, `Not found. Send MCP requests to ${MCP_PATH}.`);
      return;
    }

    // ---- /mcp handling ----

    // Accept credentials via query params for clients that can't set headers.
    applyQueryAuth(req);

    // Resolve an OAuth Bearer access token to { jwt, wsid }. It WINS over a ?token= /
    // x-webcake-jwt pair: a Bearer from our OAuth flow is what the last Connect issued, so
    // it's the renewed credential when the URL still carries an old, expired one.
    const bearer = bearerFrom(req);
    const oauthCred = await resolveAccessToken(bearer);
    if (oauthCred) {
      setHeader(req, "x-webcake-jwt", oauthCred.jwt);
      if (oauthCred.wsid) setHeader(req, "x-webcake-session-id", oauthCred.wsid);
    }

    const sidHeader = header(req, "mcp-session-id");
    const jwt = header(req, "x-webcake-jwt");
    const session = sidHeader ? sessions.get(sidHeader) : undefined;

    // Unknown session (server restarted, or the request landed on another instance): the
    // spec says 404 so the client silently re-initializes — a 400 leaves it stuck.
    if (sidHeader && !session) {
      rpcError(res, 404, "Session not found (expired or server restarted) — send a new initialize request.");
      return;
    }
    if (session) {
      session.seen = Date.now();
      sessions.delete(sidHeader!);
      sessions.set(sidHeader!, session);
    }

    // An open session picks up a renewed credential in place (no re-initialize needed) — only a
    // token /@me accepts for the account verified at init. Another account's token would drive
    // this session (its saved site, open drafts) as someone else: it is left untouched and the
    // caller gets 404, so its client re-initializes a session of its own.
    if (session && jwt && jwt !== session.api.token && !(await isDeadJwt(jwt))) {
      const check = session.account && accountOf(jwt) === session.account ? await checkToken(req) : "rejected";
      if (check === "unknown") {
        rpcError(res, 503, "Could not verify the renewed WebCake credential (backend unavailable) — retry shortly.");
        return;
      }
      if (check === "rejected") {
        rpcError(res, 404, "Session not found for this credential — send a new initialize request.");
        return;
      }
      session.api.switchToken(jwt);
      session.cred = credOf(jwt);
      const wsid = header(req, "x-webcake-session-id");
      if (wsid) session.api.switchSession(wsid);
    }

    // Enforce OAuth when enabled: no credential, or an expired/rejected WebCake token, gets
    // 401 + WWW-Authenticate so the client (re)opens the Connect page by itself.
    const dead = await isDeadJwt(session ? session.api.token : jwt);
    if (OAUTH_ENFORCED && (!jwt || dead)) {
      sendUnauthorized(req, res, dead ? "WebCake session expired — reconnect (Connect) to renew it." : "Authentication required — connect via OAuth.");
      return;
    }

    try {
      if (session) {
        track(session, res);
        const body = req.method === "POST" ? await readBody(req) : undefined;
        await runWithConfigScope(session.scope, () => session.transport.handleRequest(req, res, body));
        return;
      }

      // New session: must be an initialize POST.
      if (req.method === "POST") {
        const body = await readBody(req);
        if (isInitializeRequest(body)) {
          // This session's config = its account's saved choices (site), shared
          // by every instance; never the server's own config file.
          const account = accountOf(jwt);
          let api: WebcakeCmsApi | undefined;
          // account_id is an unverified claim: prefs are read and written only after /@me
          // accepted the token (AuthPlug checks the signature), so a forged JWT can't reach
          // someone else's. Enforced: a token the backend rejects opens no session at all (a
          // forged JWT can't fill the table and evict real ones); a timeout/5xx still goes through.
          const check = jwt && (OAUTH_ENFORCED || account) ? await checkToken(req) : "unknown";
          if (OAUTH_ENFORCED && check === "rejected") {
            if (oauthCred) await markJwtDead(jwt); // our own token wraps it: make refresh stop re-issuing it
            sendUnauthorized(req, res, "WebCake token rejected — reconnect (Connect) to renew it.");
            return;
          }
          const cred = credOf(jwt);
          if (!makeRoom(cred)) {
            rpcError(res, 503, "Too many open sessions — retry shortly.");
            return;
          }
          let verified: { token: string; ok: Promise<boolean> } | undefined =
            check === "ok" ? { token: jwt!, ok: Promise.resolve(true) } : undefined;
          const verifiedAccount = account && check === "ok" ? account : undefined;
          const values = verifiedAccount ? await loadPrefs(verifiedAccount) : {};
          // Confirm mode is the user's own setting on the connector (URL / header), never a stored
          // value: older versions let a tool save it, so whatever the prefs hold is dropped.
          const confirmMode = header(req, "x-webcake-confirm-mode");
          if (confirmMode) values.confirm_mode = confirmMode;
          else delete values.confirm_mode;
          const scope: ConfigScope = {
            values,
            persist: (key, value) => {
              const a = api;
              if (!account || !a) return;
              if (verified?.token !== a.token) {
                const t = a.token;
                verified = { token: t, ok: a.getMe().then(() => accountOf(t) === account, () => false) };
              }
              void verified.ok.then((ok) => ok && savePref(account, key, value));
            },
          };
          await runWithConfigScope(scope, async () => {
            const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
              sessionIdGenerator: () => randomUUID(),
              onsessioninitialized: (id: string) => {
                const s: Session = { transport, api: api!, scope, seen: Date.now(), account: verifiedAccount, cred, inflight: 0 };
                track(s, res); // the initialize request itself
                sessions.set(id, s);
              },
            });
            transport.onclose = () => {
              if (transport.sessionId) sessions.delete(transport.sessionId);
            };
            const sessionApi = apiFromRequest(req);
            api = sessionApi;
            // Backend rejected the token → mark it dead on every instance, so the next
            // request 401s into Connect.
            sessionApi.onAuthExpired = async () => {
              await markJwtDead(sessionApi.token);
              return null;
            };
            const server = createServer(sessionApi, { allowLocalFiles: false, tools: header(req, "x-webcake-tools"), approvalBase: publicBase(req) }); // remote: never read server-side files
            await server.connect(transport);
            await transport.handleRequest(req, res, body);
          });
          return;
        }
        rpcError(res, 400, "Bad Request: send an initialize request first (no valid mcp-session-id).");
        return;
      }

      rpcError(res, 400, "Bad Request: missing mcp-session-id.");
    } catch (e) {
      // The detail stays in the server log: a public client gets no internals.
      if ((e as any)?.status !== 413) console.error("[webcake-storefront] request failed:", e);
      if (!res.headersSent) (e as any)?.status === 413 ? sendTooLarge(res) : rpcError(res, 500, "Internal error.");
    }
  });

  await new Promise<void>((resolve) => httpServer.listen(port, resolve));
  console.error(`[webcake-storefront] Streamable-HTTP MCP ready on http://localhost:${port}${MCP_PATH}`);
}
