// Secrets at rest: token keys = sha256 hex, WebCake jwt/wsid sealed with AES-256-GCM, migration of legacy rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The migration test talks to its own schema; everything else must use the in-memory store.
const PG_URL = process.env.DATABASE_URL || process.env.WEBCAKE_POSTGRES_URL;
for (const k of ["DATABASE_URL", "WEBCAKE_POSTGRES_URL", "REDIS_URL", "WEBCAKE_REDIS_URL", "WEBCAKE_TOKEN_KEY"]) delete process.env[k];
process.env.WEBCAKE_CONFIG_DIR = mkdtempSync(join(tmpdir(), "wc-rest-"));

const { ENC_PREFIX, parseTokenKey, seal, unseal, sha256hex } = await import("../dist/auth/token-crypto.js");
const { OAUTH_TABLES_SQL, migrateOAuthAtRest } = await import("../dist/persistence/postgres.js");
const oauth = await import("../dist/auth/oauth-server.js");

const nodeSha = (s) => createHash("sha256").update(s).digest("hex");
const newKey = () => parseTokenKey(randomBytes(32).toString("base64"));

test("seal/unseal: AES-256-GCM khứ hồi, IV ngẫu nhiên, sai key hoặc bị sửa thì lỗi", () => {
  const key = newKey();
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJhY2NvdW50X2lkIjoiYSJ9.sig-ü";
  const a = seal(jwt, key);
  const b = seal(jwt, key);
  assert.ok(a.startsWith(ENC_PREFIX));
  assert.notEqual(a, b);
  assert.ok(!a.includes(jwt));
  assert.equal(unseal(a, key), jwt);
  assert.equal(seal(a, key), a, "đã seal thì không seal lần nữa");
  assert.throws(() => unseal(a, newKey()));
  const raw = Buffer.from(a.slice(ENC_PREFIX.length), "base64");
  raw[raw.length - 1] ^= 1;
  assert.throws(() => unseal(ENC_PREFIX + raw.toString("base64"), key));
  assert.throws(() => unseal(a, null), /WEBCAKE_TOKEN_KEY/);
});

test("giá trị cũ không có prefix là plaintext, đi qua nguyên vẹn; không key thì lưu plaintext", () => {
  const key = newKey();
  assert.equal(unseal("legacy.jwt.value", key), "legacy.jwt.value");
  assert.equal(unseal("legacy.jwt.value", null), "legacy.jwt.value");
  assert.equal(unseal(null, key), "");
  assert.equal(seal("plain", null), "plain");
  assert.equal(seal("", key), "");
});

test("WEBCAKE_TOKEN_KEY: chỉ nhận base64 đúng 32 byte", () => {
  assert.equal(parseTokenKey(undefined), null);
  assert.equal(parseTokenKey(""), null);
  assert.equal(parseTokenKey(randomBytes(32).toString("base64")).length, 32);
  for (const bad of ["abc", randomBytes(16).toString("base64"), randomBytes(33).toString("base64"), "!" + randomBytes(32).toString("base64"), randomBytes(32).toString("hex")])
    assert.throws(() => parseTokenKey(bad), /32 bytes/, bad);
});

test("store chỉ giữ sha256 hex của code / access / refresh token, không giữ token gốc", async () => {
  assert.equal(sha256hex("abc"), nodeSha("abc"));
  const store = await oauth.getStore();
  const { client } = await oauth.registerClient({ redirect_uris: ["http://localhost:9/cb"] });
  const verifier = "v".repeat(43);
  const st = await oauth.startAuthorize({
    client_id: client.client_id, redirect_uri: "http://localhost:9/cb", response_type: "code",
    code_challenge: oauth.s256(verifier), code_challenge_method: "S256", state: "x",
  });
  const jwt = `h.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.s`;
  const done = await oauth.completeAuthorize(st.internalState, jwt, "w");
  assert.equal(await store.takeCode(done.code), undefined, "code gốc không phải key");
  // takeCode above consumed nothing: the hashed key is still there for the real exchange.
  const tok = await oauth.exchangeToken({ grant_type: "authorization_code", code: done.code, client_id: client.client_id, redirect_uri: "http://localhost:9/cb", code_verifier: verifier });
  assert.equal(tok.ok, true);
  const { access_token, refresh_token } = tok.body;
  assert.equal(await store.getAccess(access_token), undefined);
  assert.equal((await store.getAccess(sha256hex(access_token)))?.cred.jwt, jwt);
  assert.equal((await oauth.resolveAccessToken(access_token))?.wsid, "w");
  const again = await oauth.exchangeToken({ grant_type: "refresh_token", refresh_token, client_id: client.client_id });
  assert.equal(again.ok, true);
  await oauth.revokeToken(again.body.access_token);
  assert.equal(await oauth.resolveAccessToken(again.body.access_token), undefined);
});

test("migration SQL trên Postgres thật: key cũ → sha256 hex như Node, jwt/wsid được seal, chạy lại không đổi gì", { skip: !PG_URL && "cần DATABASE_URL" }, async () => {
  const { Client } = createRequire(import.meta.url)("pg");
  const db = new Client({ connectionString: PG_URL });
  await db.connect();
  const schema = `wc_test_${randomBytes(4).toString("hex")}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}; SET search_path TO ${schema}`);
    await db.query(OAUTH_TABLES_SQL);
    const exp = Date.now() + 3_600_000;
    const access = randomBytes(32).toString("base64url");
    const refresh = randomBytes(32).toString("base64url");
    const code = randomBytes(32).toString("base64url");
    const jwt = "legacy.jwt.ü";
    await db.query(`INSERT INTO oauth_access_tokens (token, jwt, wsid, expires_at) VALUES ($1,$2,'ws',$3)`, [access, jwt, exp]);
    await db.query(`INSERT INTO oauth_refresh_tokens (token, jwt, wsid, client_id, expires_at) VALUES ($1,$2,'',$3,$4)`, [refresh, jwt, "c", exp]);
    await db.query(`INSERT INTO oauth_codes (code, client_id, redirect_uri, code_challenge, jwt, wsid, expires_at) VALUES ($1,'c','r','x',$2,NULL,$3)`, [code, jwt, exp]);

    // No key yet: tokens hashed, credential stays plaintext.
    await migrateOAuthAtRest(db, null);
    let a = (await db.query(`SELECT * FROM oauth_access_tokens`)).rows[0];
    assert.equal(a.token, nodeSha(access));
    assert.equal(a.jwt, jwt);
    assert.equal(a.jwt_hash, nodeSha(jwt));

    const key = newKey();
    await migrateOAuthAtRest(db, key);
    const snap = async () => ({
      a: (await db.query(`SELECT * FROM oauth_access_tokens`)).rows,
      r: (await db.query(`SELECT * FROM oauth_refresh_tokens`)).rows,
      c: (await db.query(`SELECT * FROM oauth_codes`)).rows,
    });
    const s1 = await snap();
    [a] = s1.a;
    const [r] = s1.r;
    const [c] = s1.c;
    assert.deepEqual([a.token, r.token, c.code], [nodeSha(access), nodeSha(refresh), nodeSha(code)]);
    assert.ok(a.jwt.startsWith(ENC_PREFIX) && a.wsid.startsWith(ENC_PREFIX) && r.jwt.startsWith(ENC_PREFIX) && c.jwt.startsWith(ENC_PREFIX));
    assert.deepEqual([unseal(a.jwt, key), unseal(a.wsid, key), unseal(r.jwt, key), unseal(c.jwt, key)], [jwt, "ws", jwt, jwt]);
    assert.equal(r.wsid, "");
    assert.equal(c.wsid, null);
    assert.equal(r.jwt_hash, nodeSha(jwt));

    await migrateOAuthAtRest(db, key);
    assert.deepEqual(await snap(), s1, "chạy lần 2 không đổi gì");
  } finally {
    await db.query(`DROP SCHEMA ${schema} CASCADE`).catch(() => {});
    await db.end();
  }
});
