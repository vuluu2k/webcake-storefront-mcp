// serve: an open session takes a renewed token only from the account /@me verified at initialize.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const listen = (srv) => new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv.address().port)));
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
// "<header>.<payload>.good" passes the fake backend's signature check, ".bad" doesn't.
const jwt = (payload, sig = "good") => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;

test("phiên đang mở: token gia hạn cùng account thì nhận, account khác / token giả thì 403 và phiên giữ nguyên", async (t) => {
  // Fake backend: /@me answers for a validly "signed" token, echoing its account + a label.
  const api = createServer((req, res) => {
    const token = String(req.headers.authorization || "").replace(/^Bearer /, "");
    if (!token.endsWith(".good")) return res.writeHead(401).end("Unauthorized");
    const c = claims(token);
    if (req.url.startsWith("/api/v1/@me")) return res.end(JSON.stringify({ data: { id: c.account_id, first_name: c.label } }));
    res.end('{"data":[]}');
  });
  const apiPort = await listen(api);
  const probe = createServer();
  const port = await listen(probe); // a free port for serve
  await new Promise((r) => probe.close(r));
  const env = { ...process.env, WEBCAKE_API_URL: `http://127.0.0.1:${apiPort}`, WEBCAKE_CONFIG_DIR: mkdtempSync(join(tmpdir(), "wc-sess-")) };
  for (const k of ["DATABASE_URL", "REDIS_URL", "WEBCAKE_REDIS_URL", "WEBCAKE_TOKEN", "WEBCAKE_SESSION_ID"]) delete env[k];
  const child = spawn(process.execPath, ["dist/index.js", "serve", "--port", String(port)], { env, stdio: ["ignore", "ignore", "pipe"] });
  t.after(() => (child.kill(), api.close()));
  let log = "";
  await new Promise((ok, fail) => {
    child.stderr.on("data", (d) => /ready/.test((log += d)) && ok());
    child.on("exit", (code) => fail(new Error(`serve exited (${code}): ${log}`)));
  });

  const mcp = `http://127.0.0.1:${port}/mcp`;
  const post = (token, body, sid) =>
    fetch(mcp, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "x-webcake-jwt": token, ...(sid ? { "mcp-session-id": sid } : {}) },
      body: JSON.stringify(body),
    });
  const whoami = async (token, sid) => {
    const r = await post(token, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_current_context", arguments: {} } }, sid);
    if (r.status !== 200) return r.status;
    const data = JSON.parse((await r.text()).match(/^data: (.*)$/m)[1]);
    return JSON.parse(data.result.content[0].text).account;
  };

  const first = jwt({ account_id: "acc-1", label: "first" });
  const init = await post(first, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  assert.equal(init.status, 200);
  const sid = init.headers.get("mcp-session-id");
  await init.text();
  assert.deepEqual(await whoami(first, sid), { id: "acc-1", name: "first" });

  // another account's valid token → refused, the session still runs as acc-1
  assert.equal(await whoami(jwt({ account_id: "acc-2", label: "other" }), sid), 403);
  // a forged token claiming acc-1 (/@me rejects it) → refused too
  assert.equal(await whoami(jwt({ account_id: "acc-1", label: "forged" }, "bad"), sid), 403);
  assert.equal((await whoami(first, sid)).name, "first");

  // a renewed token of the same account is picked up in place
  const renewed = jwt({ account_id: "acc-1", label: "renewed" });
  assert.equal((await whoami(renewed, sid)).name, "renewed");
});
