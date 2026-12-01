/**
 * Secrets at rest for the remote server's OAuth store.
 *
 * - Bearer secrets (access/refresh tokens, authorization codes) are stored and looked up by
 *   sha256hex(token): a leaked table or Redis dump can't be replayed as a Bearer.
 * - The WebCake credential (jwt, wsid) must be read back, so it is encrypted with AES-256-GCM
 *   under WEBCAKE_TOKEN_KEY (base64, 32 bytes): `enc:v1:` + base64(iv(12) | tag(16) | ciphertext).
 *   A value without the prefix is legacy plaintext and passes through unchanged.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const ENC_PREFIX = "enc:v1:";

export function sha256hex(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** Decode a WEBCAKE_TOKEN_KEY. Unset → null; anything but canonical base64 of 32 bytes throws. */
export function parseTokenKey(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const v = raw.trim();
  const key = Buffer.from(v, "base64");
  // Buffer.from is lenient (skips junk); a round trip proves the text was exactly 32 bytes of base64.
  if (key.length !== 32 || key.toString("base64") !== v) {
    throw new Error("WEBCAKE_TOKEN_KEY must be base64 of exactly 32 bytes (generate: openssl rand -base64 32).");
  }
  return key;
}

let cached: Buffer | null | undefined;

/** The process key, resolved once. Throws on a malformed key; warns once when it is missing. */
export function tokenKey(): Buffer | null {
  if (cached !== undefined) return cached;
  cached = parseTokenKey(process.env.WEBCAKE_TOKEN_KEY);
  // Missing key = keep working in plaintext so a deploy doesn't break before the secret exists.
  if (!cached) console.error("[oauth] WEBCAKE_TOKEN_KEY is not set: WebCake jwt/wsid are stored UNENCRYPTED. Set it (openssl rand -base64 32).");
  return cached;
}

/** Encrypt for storage. No key, empty or already sealed → returned as is. */
export function seal(v: string, key: Buffer | null = tokenKey()): string {
  if (!key || !v || v.startsWith(ENC_PREFIX)) return v;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(v, "utf8"), c.final()]);
  return ENC_PREFIX + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

/** Decrypt a stored value; a value without the prefix is legacy plaintext. Throws on a wrong key or tampering. */
export function unseal(v: string | null | undefined, key: Buffer | null = tokenKey()): string {
  if (!v) return "";
  if (!v.startsWith(ENC_PREFIX)) return v;
  if (!key) throw new Error("WEBCAKE_TOKEN_KEY is not set but the store holds encrypted credentials.");
  const buf = Buffer.from(v.slice(ENC_PREFIX.length), "base64");
  const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}
