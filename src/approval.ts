/**
 * Out-of-chat approval, for clients that have no confirmation dialog (no MCP elicitation).
 * A gated tool returns a link; the user opens it in their browser and presses Approve; the AI's
 * next call with the SAME arguments runs. The answer never passes through the model, and an
 * approval is for one exact call (owner + site + tool + arguments), used once, for 10 minutes.
 *
 * Remote: the page is served by `serve` itself (http.ts). stdio: by a loopback listener started
 * on first use. Store: Redis when configured (any instance may get the browser's request), else
 * process memory.
 * ponytail: without Redis a multi-instance deploy can lose a pending approval on another
 * instance (the user just gets a new link) — add a Postgres table if that deploy exists.
 * ponytail: whoever can POST to the link can press the button — an AI with its own browser or
 * shell, or one that writes a backend HTTP function that fetches it. A form on another site is
 * refused (Origin), nothing more. Binding the page to the WebCake login would close it.
 */
import { createHash, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { getRedis } from "./persistence/redis.js";

type Approval = { id: string; key: string; summary: string; status: "pending" | "yes" | "no" };

const TTL_MS = 10 * 60_000;
const PREFIX = "wc:sf:approval:";
const mem = new Map<string, { value: string; exp: number }>();

async function put(key: string, value: string): Promise<void> {
  const redis = getRedis();
  if (redis) return void (await redis.set(PREFIX + key, value, "PX", TTL_MS));
  for (const [k, v] of mem) if (v.exp < Date.now()) mem.delete(k);
  if (mem.size >= 5000) mem.delete(mem.keys().next().value!); // oldest first
  mem.set(key, { value, exp: Date.now() + TTL_MS });
}
async function get(key: string): Promise<string | null> {
  const redis = getRedis();
  if (redis) return redis.get(PREFIX + key);
  const hit = mem.get(key);
  return hit && hit.exp >= Date.now() ? hit.value : null;
}
/** true = this caller removed it (used to hand an answer to exactly one call). */
async function del(key: string): Promise<boolean> {
  const redis = getRedis();
  if (redis) return Number(await redis.del(PREFIX + key)) > 0;
  return mem.delete(key);
}
const load = async (id: string): Promise<Approval | null> => {
  const raw = await get(`id:${id}`);
  return raw ? (JSON.parse(raw) as Approval) : null;
};

/** Same call → same text, whatever order the model sent the keys in. */
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

/**
 * The user's answer for this exact call: "yes" / "no" once they pressed a button (the approval is
 * then spent), otherwise the URL of the page where they answer (created on the first call).
 */
export async function userApproval(owner: string, tool: string, args: unknown, summary: string, base: string): Promise<"yes" | "no" | { url: string }> {
  const key = `key:${createHash("sha256").update(`${owner}\n${tool}\n${canonical(args)}`).digest("hex")}`;
  const known = await get(key);
  let a = known ? await load(known) : null;
  if (a && a.status !== "pending") {
    const mine = await del(`id:${a.id}`); // of several identical calls at once, one gets the answer
    await del(key);
    if (mine) return a.status;
    a = null;
  }
  const id = a?.id ?? randomBytes(24).toString("base64url");
  if (!a) {
    await put(`id:${id}`, JSON.stringify({ id, key, summary, status: "pending" } satisfies Approval));
    await put(key, id);
  }
  return { url: `${base}/approve/${id}` };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function page(title: string, body: string): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} — WebCake</title>
<style>body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#f6f7f9;color:#16181d}main{max-width:560px;margin:8vh auto;padding:28px;background:#fff;border-radius:14px;box-shadow:0 2px 16px #0001}
h1{font-size:20px;margin:0 0 6px}p{margin:6px 0;color:#555}pre{background:#f1f3f6;padding:12px;border-radius:8px;white-space:pre-wrap;word-break:break-word;font-size:13px;max-height:45vh;overflow:auto}
form{display:flex;gap:10px;margin-top:18px}button{flex:1;padding:12px;border:0;border-radius:9px;font:600 16px system-ui;cursor:pointer}.yes{background:#f36b21;color:#fff}.no{background:#e7e9ee;color:#16181d}</style></head>
<body><main><h1>${esc(title)}</h1>${body}</main></body></html>`;
}

function send(res: ServerResponse, status: number, html: string): void {
  res.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "referrer-policy": "same-origin", // not no-referrer: that makes the page's own form send "Origin: null"
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
  });
  res.end(html);
}

/** GET shows the change and two buttons; only the POST from a button answers (a link preview,
 *  a crawler or a fetch of the URL changes nothing). Returns false when the path is not ours. */
export async function handleApproval(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  const id = /^\/approve\/([\w-]{16,64})$/.exec(path)?.[1];
  if (!id) return false;
  const a = await load(id);
  if (!a) {
    send(res, 404, page("Yêu cầu đã hết hạn / Request expired", "<p>Yêu cầu xác nhận này không còn hiệu lực. Hãy nhờ AI thực hiện lại để nhận đường dẫn mới.</p><p>This confirmation is no longer valid. Ask the AI again to get a new link.</p>"));
    return true;
  }
  // The button is pressed on this page: a form on another site (a page the AI built, say) is not it.
  const origin = req.headers.origin;
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0].trim();
  if (req.method === "POST" && origin && !origin.endsWith(`://${host}`)) {
    send(res, 403, page("Không hợp lệ / Not allowed", "<p>Hãy mở đường dẫn xác nhận trực tiếp trên trình duyệt. / Open the approval link directly in your browser.</p>"));
    return true;
  }
  if (req.method === "POST" && a.status === "pending") {
    let body = "";
    for await (const chunk of req) if ((body += chunk).length > 1024) break;
    const answer = new URLSearchParams(body).get("answer");
    if (answer === "yes" || answer === "no") {
      a.status = answer;
      await put(`id:${id}`, JSON.stringify(a));
      await put(a.key, id);
    }
  }
  if (a.status === "pending")
    send(res, 200, page("AI muốn thực hiện thay đổi này / The AI wants to make this change",
      `<p>Chỉ bấm Đồng ý nếu chính bạn đã yêu cầu. / Approve only if you asked for it.</p><pre>${esc(a.summary)}</pre>
<form method="post"><button class="no" name="answer" value="no">Từ chối / Decline</button><button class="yes" name="answer" value="yes">Đồng ý / Approve</button></form>`));
  else
    send(res, 200, page(a.status === "yes" ? "Đã đồng ý / Approved" : "Đã từ chối / Declined",
      a.status === "yes"
        ? "<p>Quay lại cuộc trò chuyện và báo AI tiếp tục. / Go back to the chat and tell the AI to continue.</p>"
        : "<p>Không có gì thay đổi. Bạn có thể đóng trang này. / Nothing was changed. You can close this page.</p>"));
  return true;
}

let local: Promise<string> | undefined;
/** stdio has no web server: a loopback listener for the approval page, started on first use. */
export function localApprovalBase(): Promise<string> {
  return (local ??= new Promise((ok, fail) => {
    const srv = createServer((req, res) => {
      handleApproval(req, res, new URL(req.url ?? "/", "http://x").pathname)
        .then((ours) => ours || res.writeHead(404).end())
        .catch(() => res.headersSent || res.writeHead(500).end());
    });
    srv.on("error", fail);
    srv.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(srv.address() as AddressInfo).port}`));
    srv.unref(); // never keeps the MCP process alive
  }));
}
