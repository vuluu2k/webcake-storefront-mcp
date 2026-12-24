<p align="center">
  <img src="./assets/logo.svg" alt="WebCake Storefront MCP" width="96" height="96">
</p>

<h1 align="center">WebCake Storefront MCP</h1>

**English** · [Tiếng Việt](./README.vi.md)

[![npm version](https://img.shields.io/npm/v/webcake-storefront-mcp?color=cb3837&logo=npm)](https://www.npmjs.com/package/webcake-storefront-mcp)
[![npm downloads](https://img.shields.io/npm/dm/webcake-storefront-mcp?color=cb3837&logo=npm)](https://www.npmjs.com/package/webcake-storefront-mcp)
[![GitHub stars](https://img.shields.io/github/stars/vuluu2k/webcake-storefront-mcp?style=social)](https://github.com/vuluu2k/webcake-storefront-mcp/stargazers)
[![MCP](https://img.shields.io/badge/Model_Context_Protocol-server-6E56CF)](https://modelcontextprotocol.io)

> **Describe a store page in plain words — your AI builds it, validates it, and publishes it to your WebCake storefront.**

> ⭐ **If this saves you an afternoon of dragging blocks around, [give it a star](https://github.com/vuluu2k/webcake-storefront-mcp) — every star keeps a solo project alive.**

> *"Build a page for my coffee shop — a hero with a Shop Now button, a product grid, and an order form. Save it and publish."*

…and a real, **editable** page appears on your WebCake/StoreCake site. No dragging blocks, no learning the schema, no hand-writing JSON.

---

## 🧩 How it works

This server is the **bridge** between your AI assistant and your storefront. The AI never *guesses* what a
page looks like — it asks this MCP, which knows the entire BuilderX component model, validates the result, and saves it.

```text
   You              AI assistant          webcake-storefront MCP          WebCake / StoreCake
  ┌──────┐  prompt  ┌────────────┐  tools ┌───────────────────────┐  API ┌──────────┐
  │ idea │ ───────► │  Claude /  │ ─────► │ • knows the BuilderX  │ ───► │  a real  │
  │      │          │  Cursor /  │        │   component model     │      │ editable │
  │      │ ◄─────── │  Windsurf  │ ◄───── │ • builds + validates  │ ◄─── │  page on │
  └──────┘ live URL └────────────┘ result │ • saves + publishes   │      │ your site│
                                          └───────────────────────┘      └──────────┘
```

1. **You ask** in plain language — goal, brand, sections, products, form fields.
2. **The AI learns the model** from the MCP: the element catalog, the CSS-grid layout, the breakpoints — so it builds a *real* storefront page, not a guess.
3. **It assembles + validates** the `{ sections: [...] }` page source. `validate_page` catches duplicate ids, broken grids, and form fields without a name **before** anything is saved.
4. **It saves** to your site — dry-run preview first, then for real — and `publish_site` makes it live.
5. **You get the preview URL** — open it, tweak in the editor, done.

### Why it's reliable

| | |
|---|---|
| 📚 **Knows the real model** | Serves 130+ BuilderX component types (text, image, button, form, product grid, cart, countdown, gallery…) ported **straight from the builder's own factory** — the exact same shapes the editor produces. |
| ✅ **Validates before saving** | Structural checks (unique ids, valid grid, form fields with names, working event targets) so the page isn't broken when it lands. |
| 🛡️ **Safe by default** | Every write is **dry-run first** — preview the change, nothing touches your site until you confirm. |
| ✏️ **Edits surgically** | Ask for one change ("make the CTA green") and it edits *only* that element — every other id, style, and block stays exactly as it was. |

> 💡 Selling **COD or online**? It speaks the full commerce model too — products, variations, cart, orders, promotions, combos.

---

## ✨ What you can build

One sentence to your AI → a finished, **editable** storefront page:

| | Just say… |
|---|---|
| 🛒 **Product page** | *"A one-product page for my skincare serum — gallery, price, an order form with cart."* |
| 🏬 **Storefront home** | *"A homepage — hero banner, featured product grid, a newsletter form."* |
| ⚡ **Flash sale** | *"A flash-sale page — big countdown, discounted product grid, a sticky Buy button."* |
| 🎟️ **Event / webinar** | *"A registration page — countdown, agenda, a sign-up form."* |
| 💌 **Invitation** | *"A wedding invite — names, date, a map, an RSVP form."* |
| 📰 **Blog / content** | *"A blog index with featured posts and a subscribe box."* |
| 🔗 **Link-in-bio** | *"A link-in-bio — avatar, short bio, 5 link buttons, socials."* |

…then **"make the CTA green"** or **"add a 4th feature"** and it edits *only* that block.

> 🤖 Works in **Claude Desktop, Claude Code, Cursor, Windsurf, VS Code**, or any MCP-capable client — and the **build guide + element catalog tools need zero backend calls**, so you can explore the model before you even sign in.

---

## Under the hood

An MCP (Model Context Protocol) server that teaches AI agents the **WebCake/StoreCake storefront builder
(BuilderX) component model** and connects them to the backend. The AI produces the full `{ sections: [...] }`
page source; `build_page` creates the page and saves it, and `publish_site` makes the whole site live.

Beyond page authoring, it exposes your real store: pages & custom code, products, orders, collections,
blog articles, promotions, combos, themes, customers, and automation — **40 tools** loaded (domain tools take an `action`), plus `api_find` / `api_call` for the **775 backend routes** no tool covers.

| Method | Best for | Auth |
|--------|----------|------|
| **Connection link** — the hosted `/mcp` URL | Everyone: claude.ai, Claude desktop, Claude Code, Cursor, VS Code | press *Connect*, sign in to WebCake (OAuth) |
| **npx (local)** — runs on your machine | Apps without a sign-in button, offline use | `install` opens the browser, you press *Connect* |

The **build + catalog tools** (`get_build_guide`, `list_elements`, `get_element`, `new_section`,
`validate_page`) work with **zero config**; everything that reads or writes your site needs you signed in.

---

## 🚀 Get connected

**No token to copy, ever.** Give your AI app the connection link; when the WebCake page opens, press **Connect** (sign in first if asked).
The link is the hosted server's `/mcp` URL (shown on its home page, e.g. `https://<host>/mcp`). An unsigned request gets a
`401` with `WWW-Authenticate`, so every client that speaks MCP OAuth shows its own Connect / sign-in button.

### ① Claude on the web (claude.ai) or the Claude desktop app

1. **Plugins** (left sidebar) → **Add** (top right) → **Add custom connector**.
2. **Server URL** `https://<host>/mcp` → **Continue**.
3. **Name** `WebCake Storefront` (Sign-in method is already OAuth) → **Add**.
4. The WebCake page opens → **Connect**. You see "Connected to …" and WebCake under *Plugins → Your plugins*.

On a Team / Enterprise plan an admin may need to add the connector first.

### ChatGPT and Gemini (web)

- **ChatGPT** (chatgpt.com, not the phone app): **Plugins** → **Add** → **Add custom MCP server** → Name, Connection (the URL),
  Authentication **OAuth** → tick *I understand and want to continue* → **Create as plugin** → **Continue to WebCake** → **Connect**.
  It appears under *Personal*. Older versions: *Settings → Apps & Connectors → Advanced* (Developer mode).
- **Gemini** (gemini.google.com): *Connectors* → **+ Custom** → URL → *Next* → accept Google's notice → **Connect** → **Connect** on the WebCake page.
  Google only offers this to some personal accounts in some countries. Gemini CLI:
  `gemini mcp add --transport http webcake-storefront https://<host>/mcp`, then `/mcp auth webcake-storefront`.

### ② Claude Code

```bash
claude mcp add --transport http webcake-storefront https://<host>/mcp
```

Then in Claude Code type `/mcp`, pick **webcake-storefront**, choose **Authenticate**, sign in in the browser.

### ③ Cursor, VS Code, Windsurf and other apps

Only the URL goes in the config; the app shows a sign-in button (Cursor: *Settings → MCP*; VS Code asks on first use).

```jsonc
// Cursor — ~/.cursor/mcp.json (or .cursor/mcp.json in a project)
{ "mcpServers": { "webcake-storefront": { "url": "https://<host>/mcp" } } }

// VS Code — .vscode/mcp.json
{ "servers": { "webcake-storefront": { "type": "http", "url": "https://<host>/mcp" } } }

// Windsurf — ~/.codeium/windsurf/mcp_config.json
{ "mcpServers": { "webcake-storefront": { "serverUrl": "https://<host>/mcp" } } }
```

**No Connect button?** Reload or restart the app · remove the connection and add it again · sign in to webcake.io in the
browser first · check the URL ends in `/mcp`.

<details>
<summary><b>Advanced: run it on your machine with <code>npx</code></b></summary>

Needs Node.js 18+. `install` opens your browser — press *Connect* (nothing to type) — then adds the server to every AI app it
finds on this computer:

```bash
npx -y webcake-storefront-mcp@latest install   # browser Connect, every detected IDE (prod)
npx -y webcake-storefront-mcp install --dev    # developers: step-by-step wizard (environment, IDEs)
npx -y webcake-storefront-mcp login            # sign in again when the session expires
npx -y webcake-storefront-mcp uninstall        # remove it from every IDE config
```

`install` asks nothing. Your other servers are kept, and any config file it changes is backed up next to the original as
`<file>.webcake-storefront-backup`. No AI app found? It says so and exits with an error: install one and run it again, or
name it with `--ide` (`claude-desktop`, `claude-code`, `cursor`, `windsurf`, `vscode`, `codex`, `antigravity`, `gemini`,
`cline`, `kiro`, `opencode`, or `all`). Need staging or local? `--dev`, or `--env staging` / `--env local`.

> **Installed with an older version?** Run `install` again. Older versions wrote VS Code's config under the wrong key, so the
> server never appeared there, and registered Claude Code for the current folder only.

</details>

### Self-host the remote server

```bash
npx -y webcake-storefront-mcp serve --port 8787
```

Clients then add `https://<your-host>/mcp` and sign in with Connect, exactly as above (put it behind **HTTPS**).
Server-side secrets like `PEXELS_API_KEY` live on the host.

---

## ⚙️ Configuration

Two values are required: **`WEBCAKE_TOKEN`** (Bearer JWT) and **`WEBCAKE_SESSION_ID`** (sent as
`x-session-id`). You pick the **site at runtime** — just ask in chat and the AI calls `list_my_sites` /
`switch_site` (your choice is saved and reused next session), so no `WEBCAKE_SITE_ID` is needed.

Base URLs come from a **named environment** — set `WEBCAKE_ENV` (or `--env`) and you never type a URL:

| `WEBCAKE_ENV` | api | app (login) | preview |
|---|---|---|---|
| `local` | `http://localhost:24679` | `http://localhost:5173` | `demo.localhost:24679/<siteId>` |
| `staging` | `https://api.staging.storecake.io` | `https://staging.webcake.io` | `staging2.webcake.me/<siteId>` |
| **`prod`** (default) | `https://api.storefront.webcake.io` | `https://webcake.io` | `<site_slug>.webcake.me` |

Override a preset with `WEBCAKE_API_URL` / `WEBCAKE_APP_URL`. Optional, configured server-side:
`PEXELS_API_KEY` (search_images). Token / session / site can also be set
in chat via `update_auth` and `switch_site` — saved to a local config file at `~/.webcake-storefront-mcp/`.

`clone_page` opens the source page in a local Chrome (`CHROME_PATH` to pick the binary) **with Chrome's
sandbox on**. Where the sandbox can't start (some containers, root without user namespaces), set
`CHROMIUM_NO_SANDBOX=1` to run it without — a warning is logged on every launch, since a malicious page
could then reach the host process. Prefer fixing the host (non-root user, Chrome's seccomp profile).

`serve` with Postgres/Redis: set `WEBCAKE_TOKEN_KEY` (`openssl rand -base64 32`) to encrypt the stored WebCake
jwt/wsid (AES-256-GCM); OAuth tokens are only stored as SHA-256 hashes. Without it they stay plaintext and
the server logs a warning at startup.

Scripts and CI can still set `WEBCAKE_TOKEN` / `WEBCAKE_SESSION_ID` directly; for people, `login` (or Connect on the
remote URL) fills them in for you.

---

## 🧰 The tools at a glance

40 tools (most are families that pick the operation with `action`) + an API gateway over 775 backend routes. The headline group **builds pages**; the rest read and edit your live store.

| Group | Tools | Needs |
|-------|-------|-------|
| **Build a page** | `get_build_guide` · `list_elements` · `get_element` · `new_element` · `new_section` · `new_page_skeleton` · `validate_page` · `build_page` · `add_section` | catalog tools: nothing |
| **Media & ingest** | `search_images` (Pexels) · `upload_images` (CDN) · `ingest_html` · `ingest_url` (recreate a reference page) | — |
| **Pages & code** | `list_pages` · `get_page_source` · `search_page_elements` · `get_page_element` · `update_page_element(s)` · `create_page` · `update_page` · `update_page_source` · custom CSS/JS · page contents · global sections · `publish_site` | token + session |
| **Commerce** | products · orders · collections · promotions · combos | token + session |
| **Content & store** | blog articles · themes / site style · apps · customers · `send_mail` | token + session |
| **Backend code** | HTTP-function CRUD (`get_http_function`, `edit_http_function`, `run_function`, `debug_function`…) | token + session |
| **Context** | `get_current_context` · `list_my_sites` · `switch_site` · `update_auth` | token |
| **Site plans** | `get_site_subscription` (current plan, status, days left) · `count_my_sites` (by plan / custom domain / trash) · `list_plans` | token |

Every write **defaults to `dry_run=true`** — it previews the exact change and only touches your site when you re-run with `dry_run=false`.
Building and editing pages only needs that preview. **Store data, deletes, publishing, raw API writes and backend code (writing or running HTTP functions) need your own OK**: your AI app shows a confirmation dialog, or — if it has none — the AI hands you a link to a page where you press Approve. Nothing the AI sends counts as your answer.
To switch both off, **you** set `WEBCAKE_CONFIRM_MODE=auto_apply` in the MCP config (or `?confirm_mode=auto_apply` on the remote connector URL) — the AI has no tool to change it.

## 💬 Suggested prompt

> Build me a WebCake storefront page for &lt;brand/offer&gt;. Use the webcake-storefront MCP:
> call `get_build_guide`, `list_elements`, build the sections with `new_section`,
> `validate_page` until zero errors, then `build_page` (dry-run first) and `publish_site`.

---

## ⭐ Like the idea? Drop a star

This is a solo, open-source project — every ⭐ genuinely keeps it moving and helps other builders find it.

- ⭐ **[Star the repo](https://github.com/vuluu2k/webcake-storefront-mcp)** — 2 seconds, huge motivation.
- 🐛 **[Open an issue](https://github.com/vuluu2k/webcake-storefront-mcp/issues)** — a bug, a missing component, or just an idea.
- 🔁 **Share it** with anyone still building store pages block by block.

[![Star History Chart](https://api.star-history.com/svg?repos=vuluu2k/webcake-storefront-mcp&type=Date)](https://star-history.com/#vuluu2k/webcake-storefront-mcp&Date)

> Built with ❤️ for the WebCake community. Thanks for being here.
