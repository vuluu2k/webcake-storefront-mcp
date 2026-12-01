// serve: who may open a session, and which renewed token an open session takes.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const listen = (srv) => new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv.address().port)));
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
// "<header>.<payload>.good" passes the fake backend's signature check, ".bad" doesn't;
// label "blip" makes /@me answer 500 (backend hiccup, not a verdict on the token).
const jwt = (payload, sig = "good") => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;

const backend = createServer((req, res) => {
  if (req.url === "/page") return res.end("<h1>Local page</h1>"); // what ingest_url fetches
  const token = String(req.headers.authorization || "").replace(/^Bearer /, "");
  const c = (() => { try { return claims(token); } catch { return {}; } })();
  if (c.label === "blip") return res.writeHead(500).end('{"message":"upstream down"}');
  if (!token.endsWith(".good")) return res.writeHead(401).end("Unauthorized");
  if (req.url.startsWith("/api/v1/@me")) return res.end(JSON.stringify({ data: { id: c.account_id, first_name: c.label } }));
  res.end('{"data":[]}');
});
let apiPort;
const children = [];
/** Start `serve` on a free port against the fake backend; resolves to its /mcp URL. */
async function serve(extraEnv = {}) {
  const probe = createServer();
  const port = await listen(probe); // a free port for serve
  await new Promise((r) => probe.close(r));
  const env = { ...process.env, WEBCAKE_API_URL: `http://127.0.0.1:${apiPort}`, WEBCAKE_CONFIG_DIR: mkdtempSync(join(tmpdir(), "wc-sess-")) };
  for (const k of ["DATABASE_URL", "REDIS_URL", "WEBCAKE_REDIS_URL", "WEBCAKE_TOKEN", "WEBCAKE_SESSION_ID", "WEBCAKE_OAUTH", "WEBCAKE_ENV"]) delete env[k];
  const child = spawn(process.execPath, ["dist/index.js", "serve", "--port", String(port)], { env: { ...env, ...extraEnv }, stdio: ["ignore", "ignore", "pipe"] });
  children.push(child);
  let log = "";
  await new Promise((ok, fail) => {
    child.stderr.on("data", (d) => /ready/.test((log += d)) && ok());
    child.on("exit", (code) => fail(new Error(`serve exited (${code}): ${log}`)));
  });
  return `http://127.0.0.1:${port}/mcp`;
}
let mcp;

before(async () => {
  apiPort = await listen(backend);
  mcp = await serve();
});
after(() => (children.forEach((c) => c.kill()), backend.close()));

const post = (token, body, sid, url = mcp) =>
  fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "x-webcake-jwt": token, ...(sid ? { "mcp-session-id": sid } : {}) },
    body: JSON.stringify(body),
  });
const init = async (token, url) => {
  const r = await post(token, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, undefined, url);
  await r.text();
  return { status: r.status, sid: r.headers.get("mcp-session-id"), auth: r.headers.get("www-authenticate") };
};
const whoami = async (token, sid) => {
  const r = await post(token, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_current_context", arguments: {} } }, sid);
  if (r.status !== 200) return (await r.text(), r.status);
  const data = JSON.parse((await r.text()).match(/^data: (.*)$/m)[1]);
  return JSON.parse(data.result.content[0].text).account;
};

test("phiên đang mở: token gia hạn cùng account thì nhận; account khác / token giả → 404, backend trục trặc → 503; phiên giữ nguyên", async () => {
  const first = jwt({ account_id: "acc-1", label: "first" });
  const { status, sid } = await init(first);
  assert.equal(status, 200);
  assert.deepEqual(await whoami(first, sid), { id: "acc-1", name: "first" });

  // another account's valid token → 404 (its client re-initializes), the session still runs as acc-1
  assert.equal(await whoami(jwt({ account_id: "acc-2", label: "other" }), sid), 404);
  // a forged token claiming acc-1 (/@me rejects it) → 404 too
  assert.equal(await whoami(jwt({ account_id: "acc-1", label: "forged" }, "bad"), sid), 404);
  // /@me answering 500 is no verdict on the token → 503, nothing switched
  assert.equal(await whoami(jwt({ account_id: "acc-1", label: "blip" }), sid), 503);
  assert.equal((await whoami(first, sid)).name, "first");

  // a renewed token of the same account is picked up in place
  assert.equal((await whoami(jwt({ account_id: "acc-1", label: "renewed" }), sid)).name, "renewed");
});

test("initialize: token backend từ chối → 401 + WWW-Authenticate, không mở phiên; backend trục trặc thì vẫn mở", async () => {
  const forged = await init(jwt({ account_id: "acc-1", label: "x" }, "bad"));
  assert.equal(forged.status, 401);
  assert.match(forged.auth, /^Bearer error="invalid_token"/);
  assert.equal(forged.sid, null);
  assert.equal((await init("not-a-jwt")).status, 401);
  const blip = await init(jwt({ account_id: "acc-1", label: "blip" }));
  assert.equal(blip.status, 200);
  assert.ok(blip.sid);
});

test("trần phiên theo credential: đầy thì đóng phiên rảnh cũ nhất của chính nó, không đụng phiên đang có request", async () => {
  const token = jwt({ account_id: "acc-cap", label: "cap" });
  const streaming = (await init(token)).sid;
  // an open SSE stream = a request in flight on that session
  const ctl = new AbortController();
  const sse = await fetch(mcp, { headers: { accept: "text/event-stream", "x-webcake-jwt": token, "mcp-session-id": streaming }, signal: ctl.signal });
  assert.equal(sse.status, 200);
  const idle = [];
  for (let i = 0; i < 19; i++) idle.push((await init(token)).sid); // 20 = the cap
  const other = (await init(jwt({ account_id: "acc-other", label: "o" }))).sid;
  assert.equal((await init(token)).status, 200); // 21st: evicts the oldest IDLE one of this credential
  assert.equal(await whoami(token, idle[0]), 404);
  assert.equal((await whoami(token, idle[1])).id, "acc-cap");
  assert.equal((await whoami(token, streaming)).id, "acc-cap"); // in flight: kept although oldest
  assert.equal((await whoami(jwt({ account_id: "acc-other", label: "o" }), other)).id, "acc-other"); // other credential untouched
  ctl.abort();
});

test("SSRF guard: bật khi serve, tắt khi chính server chạy WEBCAKE_ENV=local (dev trên localhost)", async () => {
  const token = jwt({ account_id: "acc-ssrf", label: "s" });
  const ingest = async (url) => {
    const { sid } = await init(token, url);
    const r = await post(token, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "clone", arguments: { action: "ingest_url", url: `http://127.0.0.1:${apiPort}/page` } } }, sid, url);
    return (await r.text()).match(/^data: (.*)$/m)[1];
  };
  assert.match(await ingest(mcp), /Blocked: 127\.0\.0\.1 resolves to a private/);
  const local = await serve({ WEBCAKE_ENV: "local" });
  assert.match(await ingest(local), /Local page/);
});
