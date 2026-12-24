// OAuth Client ID Metadata Documents: a client_id that is the URL of the client's own metadata
// document (no /register). Also the HSTS header. The document server below is on loopback, which is
// allowed only while the SSRF guard is off (WEBCAKE_ENV=local) — the last test turns the guard on.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

delete process.env.DATABASE_URL;
delete process.env.REDIS_URL;
process.env.WEBCAKE_ENV = "local";
const { startHttpServer } = await import("../dist/http.js");
const { isClientIdUrl, clientFromDocument } = await import("../dist/auth/oauth-server.js");
const { enableSsrfGuard } = await import("../dist/ssrf.js");

const port = 20000 + Math.floor(Math.random() * 20000);
await startHttpServer(port);
const B = `http://127.0.0.1:${port}`;

// the client's side: its metadata documents
const hits = {};
const docs = createServer((req, res) => {
  hits[req.url] = (hits[req.url] || 0) + 1;
  const self = `http://127.0.0.1:${docs.address().port}${req.url}`;
  const doc = {
    "/client.json?v=2": { client_id: self, client_name: "Test client", redirect_uris: ["http://127.0.0.1/cb"] },
    "/client.json": { client_id: self, client_name: "Test client", redirect_uris: ["http://127.0.0.1/cb", "https://evil.example/cb"] },
    "/other-id.json": { client_id: "https://someone-else.example/client.json", client_name: "x", redirect_uris: ["http://127.0.0.1/cb"] },
    "/no-name.json": { client_id: self, redirect_uris: ["http://127.0.0.1/cb"] },
    "/big.json": { client_id: self, client_name: "x".repeat(70 * 1024), redirect_uris: ["http://127.0.0.1/cb"] },
  }[req.url];
  if (req.url === "/moved.json") { res.writeHead(302, { location: "/client.json" }); return res.end(); }
  if (req.url === "/html.json") { res.writeHead(200); return res.end("<html>internal page</html>"); }
  if (!doc) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(doc));
});
await new Promise((r) => docs.listen(0, "127.0.0.1", r));
const D = `http://127.0.0.1:${docs.address().port}`;
after(() => { docs.close(); setTimeout(() => process.exit(), 50).unref(); });

const authorize = (client_id, redirect_uri = "http://127.0.0.1:53211/cb") =>
  fetch(`${B}/authorize?${new URLSearchParams({ response_type: "code", client_id, redirect_uri, state: "st",
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t2URWbuGJSstw-cM", code_challenge_method: "S256" })}`, { redirect: "manual" });

test("metadata advertises client metadata documents next to /register", async () => {
  const md = await (await fetch(`${B}/.well-known/oauth-authorization-server`)).json();
  assert.equal(md.client_id_metadata_document_supported, true);
  assert.match(md.registration_endpoint, /\/register$/);
});

test("HSTS is sent on https responses only", async () => {
  const https = { "x-forwarded-proto": "https", "x-forwarded-host": "mcp.example.com" };
  for (const path of ["/", "/mcp", "/.well-known/oauth-protected-resource"]) {
    const r = await fetch(`${B}${path}`, { method: path === "/mcp" ? "POST" : "GET", headers: https });
    assert.equal(r.headers.get("strict-transport-security"), "max-age=31536000; includeSubDomains", path);
  }
  assert.equal((await fetch(`${B}/`)).headers.get("strict-transport-security"), null);
});

test("a metadata-document client_id starts the flow: loopback redirect on any port, document fetched once", async () => {
  const id = `${D}/client.json`;
  const r = await authorize(id);
  assert.equal(r.status, 302);
  assert.match(r.headers.get("location"), /state=/);
  assert.match(r.headers.get("set-cookie"), /Max-Age=1800/);
  assert.equal((await authorize(id, "http://127.0.0.1:9/cb")).status, 302);
  assert.equal(hits["/client.json"], 1, "the document is cached");
  // the document cannot widen the redirect policy, and the path still has to match
  assert.equal((await authorize(id, "https://evil.example/cb")).status, 400);
  assert.equal((await authorize(id, "http://127.0.0.1:9/elsewhere")).status, 400);
  assert.equal((await authorize(id, "http://localhost:9/cb")).status, 400);
});

test("requests for the same new document share one fetch", async () => {
  const rs = await Promise.all(Array.from({ length: 12 }, () => authorize(`${D}/client.json?v=2`)));
  assert.deepEqual(rs.map((r) => r.status), Array(12).fill(302));
  assert.equal(hits["/client.json?v=2"], 1);
});

test("a bad document is refused, without telling the caller what the URL answered", async () => {
  for (const path of ["/other-id.json", "/no-name.json", "/big.json", "/moved.json", "/html.json", "/missing.json"]) {
    const r = await authorize(`${D}${path}`);
    assert.equal(r.status, 400, path);
    const body = await r.text();
    assert.match(body, /Unknown client_id/, path);
    assert.doesNotMatch(body, /internal page|HTTP 404|HTTP 302|someone-else/, path);
  }
  await authorize(`${D}/missing.json`);
  assert.equal(hits["/missing.json"], 1, "a failed document is not fetched again within a minute");
});

test("what counts as a client_id URL, and what a document must hold", () => {
  for (const ok of ["https://app.example.com/oauth/client.json", "https://app.example.com/c?v=1"]) assert.equal(isClientIdUrl(ok), true, ok);
  for (const no of ["abc123", "https://app.example.com", "https://app.example.com/", "https://u:p@app.example.com/c", "https://app.example.com/c#f",
    "https://APP.example.com/c", "https://app.example.com/a/../c", "ftp://app.example.com/c", "https://app.example.com/c\n", `https://a.example/${"x".repeat(2100)}`])
    assert.equal(isClientIdUrl(no), false, no);
  const url = "https://app.example.com/client.json";
  const c = clientFromDocument(url, { client_id: url, client_name: "App", redirect_uris: ["https://claude.ai/api/mcp/auth_callback", "https://evil.example/cb", 7] });
  assert.deepEqual(c.redirect_uris, ["https://claude.ai/api/mcp/auth_callback"]);
  const big = clientFromDocument(url, { client_id: url, client_name: "n".repeat(5000), redirect_uris: Array.from({ length: 50 }, (_, i) => `http://127.0.0.1/cb${i}`) });
  assert.equal(big.client_name.length, 200);
  assert.equal(big.redirect_uris.length, 20);
  assert.equal(c.client_id, url);
  for (const bad of [null, [], "x", { client_id: url + "x", client_name: "App", redirect_uris: ["http://127.0.0.1/cb"] }, { client_id: url, redirect_uris: ["http://127.0.0.1/cb"] },
    { client_id: url, client_name: "App", redirect_uris: ["https://evil.example/cb"] }, { client_id: url, client_name: "App" }])
    assert.equal(typeof clientFromDocument(url, bad), "string", JSON.stringify(bad));
});

// last: the guard is process-wide
test("hosted (SSRF guard on): no http client_id, and a URL that resolves to a private address is not fetched", async () => {
  enableSsrfGuard();
  assert.equal(isClientIdUrl(`${D}/client.json`), false);
  const before = { ...hits };
  assert.equal((await authorize(`${D}/client.json`)).status, 400); // now an unknown, unregistered id
  assert.equal((await authorize(`https://localhost:${docs.address().port}/fresh.json`)).status, 400);
  assert.deepEqual(hits, before, "nothing was fetched");
});
