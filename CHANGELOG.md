# Changelog

**English** · [Tiếng Việt](./CHANGELOG.vi.md)

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
## [2.29.0] - 2026-12-24

### Added
- The remote `serve` server now accepts the https URL of a Client ID Metadata Document as an OAuth `client_id`, so a client can connect without calling `/register` as long as the document lists an allowed redirect URI, with loopback addresses matching on any port.
- The remote `serve` server now sends a `Strict-Transport-Security` header on every https response.
- `search_tools` results and a tool family's `help: true` output now include sample calls under `examples`, and a family's invalid-arguments error shows one.

### Changed
- The examples in `tools/list`, including those for the page-cloning and site-creation flows, are now realistic calls in place of generated placeholders.
- Parameter descriptions on tool families now start with the expected type, such as `integer:` or `boolean:`, when it is not a plain string and the actions agree on it.

### Fixed
- `edit_http_function` can now be called through `cms_function`, where its own `action` argument is named `edit_action`, while `invoke_tool` still takes `action`.
- `cms_function` now returns an error listing the valid actions when `action` is missing or unknown, instead of crashing.

## [2.28.0] - 2026-12-24

### Added
- When the client has no confirmation dialog (MCP elicitation), a gated tool returns an `approve_url` to a page where you approve or decline, and an approval covers one call with the same arguments on the same site, once, within 10 minutes.
- You can turn confirmation off by setting `auto_apply` yourself with the `WEBCAKE_CONFIRM_MODE` environment variable in stdio mode, or with `?confirm_mode=` or the `x-webcake-confirm-mode` header on the remote `serve` server.

### Changed
- In `always_confirm` mode (the default), store data writes now run only after you approve them yourself, and the `confirm` argument sent by the AI is ignored.
- `delete_page`, `delete_collection`, `delete_article`, `delete_global_source`, `delete_global_section`, `uninstall_app`, `publish_site`, `api_call` writes, `create_cms_file`, `update_cms_file`, `edit_http_function`, `update_http_function`, `run_function` and `restore_file_version` now also wait for your approval in `always_confirm` mode, while building and editing pages does not.
- A `confirm_mode` value saved by an earlier version is now ignored, so if you had saved `auto_apply` you need to set it again in your MCP config or connector URL.

### Removed
- The `toggle_confirm_mode` tool is removed, so the AI can no longer change the confirmation mode.

### Fixed
- API requests whose path contains `..`, `?`, `#` or a backslash are now refused, so a crafted ID can no longer redirect a tool call to a different route and bypass its safeguards.

## [2.27.0] - 2026-12-23

### Changed
- In `always_confirm` mode (the default), `create_product`, `update_product`, `delete_product`, `set_product_published`, `create_product_category`, `update_product_category`, `delete_product_category`, `create_or_update_review`, `create_contact`, `upsert_customer_tag`, `assign_customer_tags`, `create_automation`, `update_automation`, `delete_automation`, `send_mail`, `create_appointment_calendar`, `update_appointment_calendar` and `create_course` now only return a preview until called again with `confirm: true`, while `auto_apply` mode runs them immediately.
- The Terminal text in the install videos on the guide page served at `GET /` by the remote `serve` server is larger, and long lines wrap.

### Fixed
- The install videos on the guide page now zoom to fit the dialog or area being used at each step, without cutting off its edges.

## [2.26.1] - 2026-12-22

### Changed
- The install videos on the guide page served at `GET /` by the remote `serve` server now show the browser, app and Terminal windows full screen, with no background visible around them.
- The Claude recording in the install video now blurs only personal information, so the plugin list and the Webcake entry are clearly visible.

### Fixed
- Text in the install videos on the guide page is sharper and no longer smeared, as the videos are now rendered at 1920×1080 with higher quality.
- The timeline dots in the guide page's "What's new" list now sit centered on the line.

## [2.26.0] - 2026-12-21

### Added
- The guide page served at `GET /` by the remote `serve` server has a new "How it works" section with a diagram of You → AI → MCP → your store, joined by lines with moving light dots, and five short steps.

### Changed
- The install videos on the guide page now fill the whole 1280×720 frame below the title bar, with the Claude recording covering the frame instead of shrunk, and the caption box under the video is as wide as the video with centered text.

## [2.25.0] - 2026-12-21

### Changed
- The guide page served at `GET /` by the remote `serve` server now uses the Webcake brand colors, with a new preview image (`og.png`) and a new intro and thumbnail for the install videos.

## [2.24.0] - 2026-12-21

### Added
- The guide page served at `GET /` by the remote `serve` server has a "useful features" grid with an animated illustration per feature, tool names as chips, and a "What's new" list of the latest releases linked to the changelog.

### Changed
- The guide page's install video opens with the real guide page, showing it before and after the copy button is clicked.

### Fixed
- The copy button on the guide page no longer wraps onto a second line when its label changes to "Copied".

## [2.23.0] - 2026-12-21

### Changed
- The guide page served at `GET /` by the remote `serve` server is shorter and shows two ways to connect (link or npx), matching the video tabs, with a 2×2 feature table.

## [2.22.0] - 2026-12-21

### Changed
- The guide page served at `GET /` by the remote `serve` server is simpler and easier to read, and now shows two recorded walkthrough videos (connecting with a link and installing with npx) with ElevenLabs narration.

## [2.21.0] - 2026-12-21

### Changed
- The guide page explains connecting with the Connect button (OAuth sign-in) instead of pasting a token, and opens with a narrated install video.

## [2.20.0] - 2026-12-21

### Changed
- `clone_page` sends the AI a screenshot of each section of the source page.

## [2.19.3] - 2026-12-18

### Changed
- Tool usage examples now live in each tool's `inputSchema.examples` instead of an `Example:` line at the end of its description, so MCP clients and verifymcp read them as real examples and descriptions get shorter.

## [2.19.2] - 2026-12-17

### Changed
- Tool descriptions and argument hints across `api_find`, `api_get`, `api_call`, `search_images`, `upload_images`, `publish_site`, `validate_page`, `build_page`, `get_context`, `list_my_sites`, `create_site` and the other core tools are shorter, so they use less of the agent's context.
- Every native tool and every family tool now ends its description with an `Example:` line showing a call with its required arguments.
- Family tool descriptions now cut each action summary at a sentence or word boundary (no longer mid-phrase after "e.g."), and the shared `dry_run`, `allow_shrink` and `native_gap` arguments use one consistent wording.
- Native tools without a read-only annotation now declare `destructiveHint` explicitly, so MCP clients see the same safety hints as before without relying on the spec default.

## [2.19.1] - 2026-12-10

### Added
- New `audit_page` tool: checks any page (not just a clone) for broken layout at 1440/768/390 px — sideways scroll (overflow_x), elements cut off at a screen edge (off_screen), text clipped by its box or truncated with "…" (text_clipped / text_ellipsis), overlapping text (text_overlap), broken or stretched images (image_broken / image_distorted), tall empty sections (empty_section), and on phone, text under 12px (small_text) and tap targets under 32px (tap_target) — and returns a 0-100 score per width plus design hints (type scale, text colours, section padding, long lines).
- `review_clone` now also compares the background behind each text block and each section's large pictures between source and clone, and reports clone-only layout breakage (the same issue kinds as `audit_page`), docking up to 15 points for issues the source page does not have; the score now counts only what could be measured (an identical page still scores 100).

### Fixed
- `clone_page` now waits for the page to stop changing (height and text steady for one second) after every scroll step, and scrolls again if it is still settling, so a slow-loading band is no longer captured while still an empty placeholder.
- `clone_page` now scrolls all the way to the page's true bottom and waits for the page to grow, so a lazily-loaded footer is no longer missed.
- `clone_page` now measures a banner's background image against the banner frame's own box at tablet/phone when the image's own box can't be measured there (e.g. inside a slider that gets rebuilt), instead of keeping the desktop height and misplacing the caption text.
- `clone_page` now splits off a band that is visible only on tablet/phone (e.g. a mobile-only footer accordion) into its own section, hidden on desktop and placed among the other sections by where it measures on phone, instead of losing it.
- `clone_page` now turns a column group that stacks on desktop but measures as a single row at a narrower breakpoint (e.g. a collection list becoming a tab strip) into a row at that breakpoint, instead of always keeping it a column.
- `clone_page` now sizes and aligns a button/tab row that is narrower than its row at tablet/phone to its measured width and position, instead of letting it stretch to fill the row or shift to the left edge.
- `clone_page` now gives a section that is visible only on phone the background (or gradient) of the band next to it in the same wrapper, instead of leaving it with no background and white-on-white text.
- `clone_page` now distributes the row-gap around an empty grid row left by a hidden column across the columns still visible at that width (zero when only one remains), instead of always keeping the desktop gap.

## [2.19.0] - 2026-12-10

### Added
- New `review_clone` tool: measures the source page and a built clone the same way at 1440 / 768 / 390 px (text found, left edge, width, type — font size/weight/colour, top-to-bottom order, each clone section's height against the matching stretch of the source, page height), and returns a 0-100 score per width plus overall, with issues sorted worst-first and tagged with the clone's `element_id` so they can be fixed directly with `update_page_element` / `update_page_elements`.

## [2.18.0] - 2026-12-10

### Added
- `clone_page` now returns `slug` and `is_home` for the page it captured, and, when `skip_chrome` is set, a `chrome` ref with the source's header/nav/footer sections (images rehosted) for building the clone's global header and footer.
- `create_global_section`'s `section` field now accepts a `clone_page` chrome ref (`"cache:<id>"`) directly, not only a node built with `new_section`.
- `create_product_category` now accepts an optional `slug`, so a cloned category can keep the source site's own collection handle (`/categories/<slug>`).

### Changed
- `clone_page`'s link rewriting now points a link to one of the source's own pages at the clone's own page slug (derived from the source path) instead of just stripping the `/pages/` prefix, so header, footer, and menu links to a cloned page resolve correctly once that page exists on the clone.

### Fixed
- Bumped the `css-what` dependency to `^8.1.0` (via a `package.json` override) to resolve three Dependabot-flagged vulnerabilities, and raised the minimum supported Node.js version to 20.19.

## [2.17.7] - 2026-12-10

### Fixed
- `clone_page` now turns an icon drawn by a `::before`/`::after` pseudo-element background image (e.g. the store, account, and cart icons sitting above their label) into its own picture, placed where the pseudo-element sits, instead of dropping it.
- `clone_page`'s search-icon folding now also recognizes a magnifying glass drawn as a plain painted box with a CSS background image, not only an `icon`/`image` node, and folds it into the `input-search` element's own icon setting.
- `clone_page` now sizes a section's top/bottom spacer rows and the gap between its stacked blocks, at each breakpoint, from what the source actually measures there instead of always scaling desktop spacing down to ¾ on tablet and ½ on phone.
- `clone_page`'s horizontal-swipe-row detection now also fires when the row itself measures wider than the screen at a breakpoint, not only when three or more of its children run past the row's edge.

## [2.17.6] - 2026-12-10

### Fixed
- `clone_page` now recognizes a painted `<div class="btn">` holding only its label (a button the source wires up in script) as a button, not just `<a>` and `<button>` tags.
- `clone_page` now treats faint, unfilled outline-only decorative text (a stroke at a few percent opacity, no fill) as invisible and drops it, instead of capturing its bounding box — often a rotated box thousands of pixels tall — and letting it push real content (e.g. a promotion column) onto the next line.
- `clone_page`'s section splitting now ignores an element sitting anywhere inside a fixed-position layer (e.g. a cookie banner nested in a zero-height fixed wrapper), not just an element that is itself `position: fixed`, when deciding where sections break, and now keeps a short band wrapping one narrow painted piece (e.g. a button below a block) as its own band instead of flattening it into an edge-to-edge painted section.
- `clone_page` now shrinks a button's or tab's width at a breakpoint to its measured size there only when the source actually narrows it, leaving a button the source stretches full width on phone fluid instead of pinning it to a fixed pixel width.
- `clone_page`'s product-list extraction no longer picks a text badge overlaid on the product picture (e.g. "NEW", a voucher strip) as the product name.
- `clone_page` now aligns a content-sized text inside a row to its own side (left or right, matching the source's `text-align`) once the row wraps at a narrower breakpoint, instead of always centering it.
- `clone_page`'s horizontal-swipe-row detection now reads each child's own measured box (previously missed when its wrapper was folded away during capture) and fires when a strip of small tiles or tabs runs past the screen edge, not only past the row's own right edge, and now also applies to a slider with enough cards to fill the viewport instead of skipping every slider and small-tile row.
- `clone_page` now records, per breakpoint, the column widths measured where the source still keeps every cell of a row on one line (`colWidthsBp` in `runtime.config`), so a heading next to a "see all" link no longer wraps the heading onto three lines because the link column claims the desktop layout's free space.

## [2.17.5] - 2026-12-09

### Fixed
- `clone_page` now holds an endlessly looping CSS slide or marquee at the moment its motion crosses its centered position (accounting for the animation's own delay) before measuring the page, instead of capturing it mid-run shifted sideways and spilling past the page edge.
- `clone_page` now reads the source page's `:hover` CSS rules (text color, background, border color, scale, lift) and replicates them as native hover events (`change_text_color`, `change_background`, `change_border_color`, `scale`, `transform_y`) on cloned `text`, `button`, and `image` nodes, honoring selector specificity (including Tailwind's escaped utility classes like `.hover\:bg-x`) and skipping rules that match more than 1,000 elements or target container nodes, which would otherwise create a new stacking context and bury dropdowns.
- `clone_page` now keeps a link's inline color and underline when it wraps an entire line of text, so hover styling on the surrounding element still reaches it, and gives a link in the middle of a sentence its own inline color and underline instead of letting the whole sentence's hover state apply to it.
- `clone_page` now measures each text face's letter shape (character width at regular and bold weight, x-height) and, when the source page's own font isn't one the storefront renderer can load, assigns the closest-matching Google Font instead of always falling back to the site's theme font.
- `clone_page`'s slide and carousel detection now compares each child against its own measured box rather than its text content, so a marquee or ticker correctly keeps the box holding its moving strip as the single visible slide.
- `clone_page` now keeps three or more header-style pieces separated by wide gaps (e.g. logo, menu, icons) each at its own measured share of the row's width instead of collapsing them all to content-sized columns.
- `clone_page` now turns a row of cards that lines up past its right edge on tablet or phone into a single horizontally scrollable line, with each card kept at its measured size, instead of stacking the cards one per line.
- `clone_page` now sizes a row collapsed to a single column at a breakpoint as an `fr` track instead of `max-content`, so a carousel or a percentage-wide box no longer grows to its full content width and pushes the page sideways; a hug row whose single remaining column is text still keeps the content-sized track so the text doesn't stretch to the row's full width.

## [2.17.4] - 2026-12-09

### Fixed
- `clone_page` now runs an element that spans the source page's full width (a banner, header bar, or two side-by-side pictures) edge to edge across the section's margin columns instead of confining it to the centered content column, and turns any inset inside it (e.g. a logo sitting 48px from the edge) into per-breakpoint padding on the inner box or row.
- `clone_page` now turns the gap between two source sections into a spacer on whichever plain section sits next to the painted one — with its own top and bottom amount — instead of forcing one shared top/bottom padding that made a painted card swallow the surrounding whitespace, and now clones a painted card narrower than the page as a full-width plain section containing a box that carries the paint, corners, and padding.
- `clone_page`'s section spacer rows now shrink to ¾ height on tablet and ½ on phone instead of staying desktop-sized, and a breakpoint's own measured row heights now cascade from the next-wider breakpoint instead of always resetting to the desktop base.
- `clone_page` now flattens a [[heading, tabs], "see all" link] row into one row (heading, tabs, link) before layout, so on phone the heading takes its own line and the tabs/link share the line below instead of splitting evenly into mismatched columns.
- `clone_page`'s slide detection now only drops a slide-sized element when it sits centered outside the clipping box, so a multi-slide-wide carousel track is no longer dropped as a single oversized slide, and a lone decorative element poking past the edge no longer turns an ordinary row into a carousel.
- `clone_page` now recognizes a padding-bottom used to hold an image's aspect ratio and converts it to a native `style.aspectRatio` instead of cloning it as literal padding (e.g. 715px).
- `clone_page` now keeps a bento layout (one tall tile beside two stacked tiles) as its own picture layout instead of turning it into a `grid-category` list, and no longer collapses a stack of two picture tiles into a single list card.
- `clone_page` now carries each image's measured aspect ratio, and for a small fixed-size image like a logo or badge, its measured tablet/phone size, per breakpoint, instead of letting it stretch to the source file's native ratio or keep its desktop size on narrower screens.
- `clone_page` now turns a strip of small tiles that can't fit on phone into a horizontally scrollable row (`specials.custom_css`) instead of stacking it three or more rows deep.
- `clone_page` now assigns the source page's own typeface to cloned text when it is a Google Font the storefront renderer can load, instead of always falling back to the site's theme font and risking labels wrapping differently.

## [2.17.3] - 2026-12-09

### Fixed
- `clone_page` now carries a row's measured desktop height over to the tablet and phone breakpoints only where the responsive probe at that breakpoint measured the row at the same height, sizing the row by its content on breakpoints where the source page actually lays it out shorter or taller instead of forcing one shared height everywhere.

## [2.17.2] - 2026-12-09

### Fixed
- `clone_page` now lays a picture and whatever is painted on it (a banner caption, a hero overlay, a card badge) into a single grid cell, placing each layer on top by constraint + margin instead of flattening the overlap into the wrong stacking order.
- `clone_page` now keeps a row's measured height and each child's measured vertical alignment (centered or bottom-aligned) instead of forcing every row to the builder's 50px default row height.
- `clone_page` now turns a wide space-between gap into an `fr` grid track plus the real `columnGap` instead of emitting one oversized `columnGap`.
- `clone_page` now clones a label next to its own arrow or icon (e.g. "Xem tất cả ↗") as one row instead of two overlapping columns.
- `clone_page` now collapses a grid of repeating rows (an icon grid, a logo wall, a link grid) into one row container that wraps, instead of a stack of separate row containers.
- `clone_page` now keeps small tiles (story circles, logos, swatches) at their measured pixel size and wraps them to fit the screen on phones instead of stretching one tile per line.
- `clone_page` now folds a magnifying-glass icon drawn over a search box into that `input-search` element's own icon settings instead of cloning it as a separate floating image.
- `clone_page` now clones a header pinned to the top of the source page by setting `runtime.config.position` to `sticky` (`stickyPosition: "autotop"`) on the section itself instead of producing a plain, non-sticky section.
- `clone_page` now preserves clamped text (`-webkit-line-clamp`) as the native `style.lineClamp`, and falls back to `specials.custom_css` for gradient-filled text and off-center image crops (`object-position`), both of which were previously dropped.
- A page or section write where a `text`, `button`, `image`, or container node is missing its `specials` object no longer blanks every other text element in that section in the editor; `repairSource` now fills the missing `specials` with `{}`.

## [2.17.1] - 2026-12-05

### Fixed
- The remote OAuth connector's pending-login cookie (set by `/authorize` for the consent redirect) now lives 30 minutes instead of 10, so logging into PancakeID and picking a workspace no longer expires it before `/oauth/callback` runs.
- `/oauth/callback` now redirects back to the AI app's `redirect_uri` with `error=invalid_request` (and the original `state`, no `code`) when the pending-login cookie is missing but the pending `/authorize` request itself hasn't expired, instead of showing a dead-end "This connection was not started in this browser" page.

## [2.17.0] - 2026-12-04

### Added
- The remote OAuth connector (`/register`, `/authorize`) now also accepts `redirect_uri` on `oauth-redirect.googleusercontent.com` (Google's OAuth redirect proxy) and on `pancake.vn` plus any of its subdomains.

## [2.16.0] - 2026-12-04

### Added
- The remote OAuth connector (`/register`, `/authorize`) now also accepts `redirect_uri` hosts for Gemini, Mistral's Le Chat, Perplexity, Microsoft Copilot Studio/Power Platform, Postman, Vertex AI Agent Builder, Microsoft Teams, Manus, Dify Cloud, n8n Cloud, Zapier, Make, Smithery, Raycast, and Poe, plus exact-match native-app deep links for Cursor and TP Solar Connect.

### Fixed
- The `install` command now detects, configures, and uninstalls Antigravity's MCP config at both `~/.gemini/config/mcp_config.json` and `~/.gemini/antigravity/mcp_config.json` instead of only the latter, so users on either Antigravity layout get `webcake-storefront-mcp` registered.

## [2.15.5] - 2026-12-02

### Fixed
- The remote server's `/mcp` endpoint now returns a generic "Internal error." to the client on an unhandled request failure instead of the raw error message, logging the detail server-side instead.
- `set_image_alts` now refuses an `alt_path` that walks through `__proto__`, `constructor`, or `prototype` instead of writing into them, closing a prototype-pollution path in the shared server process.
- The local `login` command's AppleScript app-activation step now escapes a literal backslash in the app name, not just double quotes, when building the `osascript` command.
- The hosted deployment's default `WEBCAKE_OAUTH_REDIRECT_HOSTS` now includes `design.toolvn.io.vn` and `bot.toolvn.io.vn`, so Webcake Design and Webcake Bot no longer get `invalid_redirect_uri` from `/register`.

## [2.15.4] - 2026-12-01

### Fixed
- The OAuth consent page no longer trusts the `client_host`/`client_name` query parameters on its own URL (anyone could forge them to make the page show a different app than the one actually requesting access); it now calls a new `GET /oauth/client-info?state=…` endpoint that looks up the pending `/authorize` request server-side by `state` and returns the real client host and name without consuming it.

## [2.15.3] - 2026-12-01

### Fixed
- OAuth codes, access tokens, and refresh tokens are now stored and looked up only by their SHA-256 hash, so a leaked database dump or Redis key listing can no longer be replayed as a Bearer credential; the underlying WebCake `jwt`/`wsid` held in Postgres rows and Redis cache values is now AES-256-GCM sealed under a new `WEBCAKE_TOKEN_KEY` env var, with `revokeJwt` matching on a separate `jwt_hash` column and a one-time startup migration sealing existing plaintext rows in place without forcing users to Connect again; an unset `WEBCAKE_TOKEN_KEY` keeps tokens in plaintext with a startup warning, and a malformed one now stops `serve` from starting.
- `clone_page`'s local Chrome capture now launches with its sandbox enabled instead of Playwright's default `--no-sandbox`, closing an escape path from a malicious source page; `CHROMIUM_NO_SANDBOX=1` is available as a logged opt-out for hosts where the sandbox cannot start.

## [2.15.2] - 2026-12-01

### Fixed
- `ingest_url`, `upload_images`, `read_image`/`read_images`, `clone_page`, and `publish_site`'s live-check now refuse a URL that resolves to a loopback, private, link-local, CGNAT, 0.0.0.0/8, unique-local, or multicast address, including an IPv4 address embedded in an IPv6 one, checking every redirect hop (up to 5); this guard only applies to a hosted `serve` instance (not `WEBCAKE_ENV=local`), so stdio keeps working with localhost URLs.
- `clone_page`'s browser capture (`serve`) now blocks popups, WebSocket connections, and service workers from reaching internal addresses the same way, and launches Chrome with WebRTC IP-leak protection, closing SSRF paths outside the main page fetch.
- `read_cached_result` and `list_cached_results` now only return cache entries created by the caller's own session, and cache ids (`cache-<uuid>` / `clone-<uuid>`) are now random instead of sequential, so one session can no longer read another session's cached `clone_page` output or other cached result.
- The 30-second cache behind `list_global_sources`/`get_global_source` and the global-sections lookups is now scoped per session and site, so a request made just after another session switched sites no longer gets served that other site's global sections/sources.
- `start_page_draft`, `add_draft_section`, `get_page_draft`, `list_page_drafts`, `commit_page_draft`, and `clear_page_draft` now verify the draft belongs to the session's current site before using it, reporting "belongs to another site — switch_site back to it" instead of the generic draft-expired error, and reconfirm the session's access to that site rather than trusting a caller-declared site id.
- The remote OAuth login flow now also accepts the WebCake token/session id via the URL `#fragment` (relayed through a same-origin POST) instead of only the query string, so they no longer appear in server access logs or in the `Referer` header of the next request; the consent screen now also shows the name/host of the client being connected, and a refresh-token grant now checks the token was issued to the requesting `client_id`.
- `/authorize`'s pending-login cookie is now required by `/oauth/callback` even when the request carries no `state` value, closing a login-binding gap for a callback link with `state` stripped.
- The local `login` command's loopback callback now rejects a request with no `state` at all, not just one with a mismatched `state`.
- The local config file at `~/.webcake-storefront-mcp/` is now created with owner-only permissions (`0700` directory, `0600` file) instead of the default umask.
- The remote server now rejects an `/mcp` request body over 20 MB and an OAuth request body over 64 KB with `413` instead of buffering it without limit.
- The remote server now closes a session that has been idle for more than 30 minutes and caps live sessions at 1000 total and 20 per credential, evicting the oldest idle session first so one client can no longer crowd out every other session.
- An open remote MCP session no longer picks up a renewed token for a different WebCake account; it now returns `404` so the caller re-initializes instead of continuing to run under the other account's site/draft state.
- A token the backend rejects at `initialize` now gets `401` without opening a session, so a forged JWT can no longer fill the session table or evict a real session; a backend timeout or `5xx` still lets the request through as before.
- The hosted deployment's nginx access log no longer records the query string, so a JWT passed via `/mcp?token=…` or `/oauth/callback?token=…` is no longer written to disk.

## [2.15.1] - 2026-12-01

### Changed
- The remote OAuth connector (`/register`, `/authorize`) now only accepts a `redirect_uri` that is a known MCP client callback (claude.ai, claude.com, chatgpt.com, platform.openai.com, vscode.dev, insiders.vscode.dev) or a loopback URI, closing an open-redirect path that let an attacker register an arbitrary callback; extra hosts can be allow-listed via `WEBCAKE_OAUTH_REDIRECT_HOSTS`.
- `/authorize` now sets a short-lived cookie tied to the pending login and `/oauth/callback` requires it, so a callback link carrying someone else's `state` can no longer bind a victim's WebCake login to an attacker's client; the cookie uses the `__Host-` prefix when served over https.
- The remote server no longer accepts a caller-chosen API host: `x-webcake-api-url` / `?api_url=` are removed from `/mcp`, and the `update_auth` tool's `api_url` argument must now match one of the built-in `ENVIRONMENTS` endpoints instead of any URL.
- `x-webcake-env: local` (and `?env=local`) is now ignored unless the server process itself is running with `WEBCAKE_ENV=local`, so a remote client can no longer redirect the server's backend calls to localhost.
- An empty `x-webcake-jwt` header is now treated the same as a missing one, so a request sending a blank token correctly gets the Connect/401 flow instead of being forwarded with no credential.
- Upgraded the `zod` dependency from 3 to 4 (fixes GHSA-mrhx-c7xc-m3w5) and switched JSON Schema generation for `search_tools`, `invoke_tool`, and every family tool's `help` action to zod 4's built-in `z.toJSONSchema`, dropping the `zod-to-json-schema` dependency; tool input/output shapes are unchanged.
- Raised the minimum supported Node.js version to 20.9 and bumped the bundled `sharp` dependency to 0.35.6.

### Internal
- Added `SECURITY.md` describing private vulnerability reporting and a weekly/PR GitHub Actions workflow that runs `npm audit` (high severity, runtime dependencies) and a TruffleHog secrets scan.

## [2.15.0] - 2026-11-30

### Changed
- feat(clone): link về site nguồn mở route của cửa hàng; sửa auto-release bị chặn (#25)
- feat(clone): ô danh mục → grid-category, thẻ bài viết → post-list, sản phẩm nhận cả theo link; thẻ có link giữ click (#24)
- fix(clone): thẻ lẻ hàng cuối vào cùng grid-product, nút mua thành nút giỏ hàng, nhận thêm kiểu giá (#23)
- feat(clone): danh sách sản phẩm thành grid-product / slider-product, không còn container chép thẻ (#22)

## [2.14.2] - 2026-11-28

### Fixed
- `build_page` now builds the new page's CSS right after creating it, so the first `preview_page` shows the real layout instead of every row stacked in one column; a CSS build failure no longer fails the create and is reported back as a warning.

## [2.14.1] - 2026-11-28

### Fixed
- `clone_page` no longer shrinks a carousel's cards into thin mobile slivers when the tablet/phone probe reports far more visible cards than the wider breakpoint (every card squeezed into view, or the probe path naming a different element); such a probed value is now discarded in favor of the usual tablet/phone guess, and is kept only when it stays within 25% of the next wider breakpoint's measurement.

## [2.14.0] - 2026-11-28

### Added
- `clone_page` now runs one narrower-width probe pass per breakpoint (1100/768/390) and turns it into real mobile layout instead of guessing: elements the source hides on smaller screens get `config.isHidden`, elements only the source shows there (a burger menu, a mobile banner, a mobile footer) are captured and placed where the phone shows them, measured font sizes and a full-width picture's measured height are stored per breakpoint, and an art-directed picture (a different crop, not just a resolution variant) is stored as per-breakpoint `config.src`.
- `clone_page` now keeps a row of small items (swatches, dots) as a row instead of stacking it on narrower breakpoints, keeps a badge or pill's pixel width, and never wraps a short label (16 characters or less).
- `get_clone_script` now also returns `probe_script` and `probe_widths` so an external browser tool (chrome-devtools, claude-in-chrome, playwright) can run the same per-breakpoint probe and send the results back as `snapshot.probes`, matching the fidelity of `clone_page`'s own capture; a snapshot without probes still clones, with a guessed tablet/phone layout.

### Changed
- When a captured row loses a cell at a breakpoint (because that cell is hidden there), the remaining cells now shift into its place in order instead of leaving an empty grid slot.

## [2.13.0] - 2026-11-28

### Added
- `clone_page` now turns a multi-card slider into the storefront's native `carousel` element, keeping every card and measuring the visible-cards-per-breakpoint from the source page (`relSlideWidth` at 1100/768/390) instead of wrapping every card into a grid that made the page roughly 1.7x longer.
- `clone_page` now measures each section's content inset at 1100/768/390 so a column-filling child keeps the source's width ratio and stays centered on tablet and laptop breakpoints, instead of sticking to the section grid's 5-10px edge.
- `clone_page`'s `rehost_images` upload now retries failed images with backoff, drops a 4xx-triggering query string before retrying, and sends browser-like `User-Agent`/`Accept`/`Referer` headers, covering every place an image can appear (`src`, quoted and unquoted `url(...)` in `runtime`/breakpoint/`style` layers, carousel slides, SVG data URIs); an image that still fails is removed from the page and reported with its error and holding element ids so `build_page` can proceed immediately.

### Fixed
- `clone_page` now reads a background `url(...)` whose filename contains parentheses (e.g. `"_(1).jpg"`) in full instead of truncating at the first `(`, which previously caused a 404 during rehosting.
- `clone_page` no longer captures a loading skeleton or tint placeholder painted underneath an image, so cloned circular images no longer show a gray overlay.
- `clone_page` now measures cloned text by its own content instead of its container box, so overflowing text in a short box keeps its real height instead of being clipped, and banner stacks keep their top/bottom inset instead of letting captions crop a heading.
- `clone_page` now keeps icons 48px and smaller at their pixel size (e.g. an account icon no longer grows) and preserves a search input's border, radius, background, and padding.
- `clone_page` no longer turns a `<button role="radio">` or `<button role="checkbox">` with a `value` attribute into a native `button` element labeled with that value; it is now captured as the bordered circular control the source page renders.
- `clone_page` no longer stretches a small empty swatch or dot into a full-width bar, keeping its pixel size and position instead.
- `clone_page` no longer misidentifies a `<header>` element nested lower in the page (e.g. inside a product block) as the site header, which previously caused that block's image, color, and size content to be dropped.

## [2.12.0] - 2026-11-28

### Added
- `clone_page` now maps a bare `<input type="search">` or a header search box identified by its name/placeholder/`aria-label` to the storefront's native `input-search` element instead of skipping it.
- `clone_page` now captures `text-decoration` (a struck-through old price, an underlined link) and strikethrough tags (`<s>`, `<del>`, `<strike>`) in cloned rich text.

### Changed
- `clone_page`'s capture (also used by the `get_clone_script` script) now dismisses cookie-consent banners, newsletter popups, and chat widgets, and scrolls instantly instead of smoothly while pre-loading lazy content, so those overlays and mid-scroll positions no longer pollute the captured sections.
- `clone_page` now tells a pinned header bar apart from a modal and its backdrop more accurately (only a full-width bar pinned at the very top and under half the viewport tall counts as a header), so dialogs are treated as dismissible overlays rather than page content.
- `clone_page` now keeps an image (or empty painted box) together with the siblings laid on top of it — a banner with a caption, a card image with a badge — as one box painted with that image instead of stacking the caption below it, and includes those background images in the `rehost_images` upload list.
- `clone_page` now keeps every card of a multi-item carousel, recording the per-view count as `slider` columns, and for a single-slide-per-view carousel keeps only the currently visible slide, excluding the other slides' text from `text_coverage_pct` (reported via a note and the offscreen character count) instead of scoring them as missing coverage.
- `clone_page`'s `text_coverage_pct` no longer counts visually-hidden (`sr-only`/clipped) text against the total, while still counting text that fades to `opacity:0` after being revealed on scroll.
- `probeColumns` (the responsive column probe `clone_page` runs per breakpoint) now ignores a carousel's off-screen slides when counting the columns actually shown.

### Fixed
- `clone_page` now resolves the real URL of a lazy-loaded image from `data-src`/`data-lazy-src`/`data-original`/`srcset` when `src` is a placeholder, instead of skipping the image as having no source.
- `clone_page` no longer drops text held inside a zero-size wrapper that doesn't clip its content, such as an inline `<a>` wrapping an absolutely-positioned marquee item.
- `clone_page` no longer captures a carousel's previous/next arrow buttons as page elements.

## [2.11.2] - 2026-11-28

### Fixed
- Remote `/mcp` requests that pass the session as `?wsid=` instead of `?session_id=` now map to the `x-webcake-session-id` header correctly; previously `wsid` was ignored and every backend call 401'd.
- The OAuth Connect flow now refuses to issue a token when the WebCake JWT carries no `session_id` claim and no `wsid` was supplied, returning a clear "WebCake session (wsid) missing" error instead of minting an OAuth token that would 401 on every call.

## [2.11.1] - 2026-11-25

### Fixed
- `list_pages`, `get_page_element`, `get_page_source`, `update_page_element`, `update_page_elements`, `update_page_source`, and `build_page`'s page lookups could return "Page not found" on the hosted server after `switch_site`, because the page-list cache was shared across every account and site for 30 s instead of being scoped to the calling client and its current site.

## [2.11.0] - 2026-11-23

### Added
- The `api_find`/`api_get`/`api_call` gateway now catalogs `get:/api/v1/org/team_site_options`, the slim team site picker route.

### Changed
- `api_get`/`api_call` now trim `data.sites` replies (e.g. the legacy `all_site_in_team` route) the same way they trim other list replies, applying `pick` and `max_items`.

## [2.10.0] - 2026-11-23

### Changed
- Page metadata writes (page `name`/`slug`/`is_homepage`/`settings`, including through `update_page_custom_code`) now go through the backend's `ai/pages/:id/meta` route, which applies the editor's own `update_page` and tags the page as AI-edited; a backend without that route (404) falls back to the plain `update_page` route automatically, without disabling the site's other AI routes.

## [2.9.0] - 2026-11-23

### Added
- `validate_page` now checks every grid-box element's `columns`/`rows`/`grid`/gaps/cell placement/`constraintX`/`constraintY`/`widthUnit`/`heightUnit`/`lockCellGrid` against the exact format BuilderX's own editor writes, reporting `GRID_EMPTY`, `GRID_TRACK`, `GRID_FORMAT`, `GRID_MISMATCH`, `LAYOUT_VALUE`, and `PADDING` findings.
- `validate_page` now reports a `VALUE_FORMAT` warning when a `style`, `config`, or `specials` value is stored in a shape real published pages don't use for that key, mined from 1,229 live pages.
- `get_element` now returns a `keys.layout` list documenting the required format of every grid/layout key and a `keys.style` list documenting the stored value format of every style key for that element type; `get_build_guide` documents the same layout value formats.

### Changed
- Grid validation and auto-repair in `build_page`/`new_section`/`update_page_source` now cover every element type whose real pages store `config.columns`/`config.rows` as grid tracks, not only `section`, `container`, `form`, `popup`, and `carousel`.
- `build_page`, `new_section`, and `update_page_source` auto-repair more mistakes before validating: out-of-format `style`/`config` values (e.g. a bare number becomes `"<N>px"`, a single `borderRadius` corner becomes all four, a pixel `lineHeight` becomes its multiplier of `fontSize`), a stale `lockCellGrid` or `config.grid` string, a `rows` entry not written in the builder's `min/max` shape, and `style.padding` on a saved grid box, which is now converted into spacer columns/rows.
- Cloned pages now store `borderRadius` as the four-value shorthand (`"Npx Npx Npx Npx"`) real pages use instead of a single value.

### Fixed
- Grid-box elements outside `section`/`container`/`form`/`popup`/`carousel` (e.g. `cart-items`, `product-overlay`) could previously be saved with no `columns`/`rows` at all and render with zero height; `build_page`/`new_section` now fill them with a working grid on save, and `validate_page` flags any that still have none.

## [2.8.2] - 2026-11-22

### Changed
- README now recommends `npx -y webcake-storefront-mcp@latest install`.

### Fixed
- `install` / `uninstall` now find every Claude Desktop config on Windows (Store package containers, `Claude-Data`, `%APPDATA%\Claude`), write to all of them and print each path; a UTF-8 BOM in a config file no longer makes it unreadable; the installer warns when Claude Desktop is still running.

## [Unreleased]

### Fixed
- `install` / `uninstall` now find every Claude Desktop config on Windows (Store package containers, `Claude-Data`, `%APPDATA%\Claude`), write to all of them and print each path; a UTF-8 BOM in a config file no longer makes it unreadable; the installer warns when Claude Desktop is still running.

### Changed
- README recommends `npx -y webcake-storefront-mcp@latest install`.

## [2.8.1] - 2026-11-20

### Changed
- `list_pages`, `get_page_source`, `update_page_element`, `update_page_elements`, `update_page_source`, `build_page`'s `new_section` save, `get_page_custom_code`/`update_page_custom_code`, and the page scans behind `search_images`/`upload_images` now read a single page's source (or page metadata without sources) through the backend's per-page routes when it has them, instead of downloading every page's source for the whole site on each call.
- `update_page_element`, `update_page_elements`, `update_page_source`, and `build_page`'s `new_section` save now send only the changed nodes as a patch when the backend supports it, instead of the whole page `source`, and let the backend rebuild that page's CSS itself instead of a separate full-site `/save` round trip that resends site settings, the cart drawer, and popups.
- `publish_site` and the CSS rebuild triggered by a popup/cart-drawer write now use dedicated backend routes that read stored page sources server-side, instead of downloading and re-uploading every page's source.
- Request bodies over 8KB (typically a large page `source`) are now sent gzip-compressed.
- `update_page_element`, `update_page_elements`, and `update_page_source` now check the saved page's version against the one just read and return `page_changed` instead of overwriting it when the page was saved elsewhere (the editor or another agent) in between; rerun the same call to read the current page and reapply the edit.
- Backends that don't yet expose these per-page routes keep working exactly as before — the fallback is automatic and transparent to every tool above.

### Fixed
- Saving a page that embeds a global section (header/footer) now correctly propagates the change to every other page embedding that same section, and `delete_page` now correctly removes the deleted page from each global section's `pages` list; both were silently no-ops because the global-sections response's nested shape (`{ data: { global_sections: [...] } }`) was read as if it were already the array.
- `validate_page`'s cross-page checks (a dangling event target, an `open_popup`'s `popup_id`, `BINDING_SCOPE`) now correctly see the site's global sources even on a backend that errors on a global-source lookup with no `component`; previously that error was swallowed and the check silently fell back to page-kind-only context, missing real problems.

## [2.8.0] - 2026-11-19

### Added
- `validate_page` now warns with new code `EMPTY_RENDER` when an element will publish as an empty box because data the renderer needs is missing: a `flash-sale` with no `specials.promotion_advance_id`, a `text-dataset`/`video-dataset`/`layout-dataset` with no `bindings`, a `notify` with no `specials.datagrid_id`, an `agency` with no `specials.datagrid_id` or `specials.agencies`, and a `rating-input` off a product page with `specials.auto_hide_without_star` not set to `false`.

## [2.7.0] - 2026-11-19

### Added
- `new_element` and `build_page` now apply the editor's own default preset for 35 element types (`swiper`'s 3 slides, `menu`'s 4 items, `tabs`, `notify`, `breadcrumb`, `checkbox-group`, `dropdown-content`, `warehouse`, `wishlist-container`, and similar) whenever the caller passes no `children`, so a freshly built element looks the same as one dropped from the editor's picker; pass `preset:false` to opt out.
- `get_element`'s `relations` now names, for each of those 35 preset types, whether it only shows up with real site data or the right page context, or that `new_element` seeds it with the editor's default children/settings when none are given.
- `list_bindings` now documents the `separator` dataset (`separator::hide_last_element`, used between repeated `bonus-items`/`cart-items`/`order-items`) and the `course` dataset (a course product inside `lesson-items`/`list-courses`, bound like `product` plus a client-filled `product::lesson_thumbnail`); a binding `name` written as the editor's own `"dataset::field"` template is now also accepted.

### Fixed
- `new_element` and `build_page` now apply the caller's `specials` even for element types (`swiper`, `paypal-button`, `image`) whose factory previously ignored `opts.specials`.
- `submenu` and `member-dropdown` elements built by `new_element`/`build_page` no longer dump every builder option (`style`, `config`, `events`, `bindings`, layout keys) into `specials`; only the type's own loose keys and an explicit `opts.specials` are kept, matching what the editor actually writes.
- `validate_page`'s `NOT_RENDERED` check (and `get_element`'s rendered-type data) now correctly flags `purchase-history` as not rendered, matching `product-add-to-cart`, since neither has an HTML builder branch and both only ever had CSS; `textarea` is now correctly recognized as rendered and no longer wrongly flagged.

## [2.6.1] - 2026-11-19

### Added
- `validate_page` now raises error code `PAGE_CRASH` for a `checkbox-group` without `specials.options` or a `number-step` with `runtime.config.buttons_in_row` 0 or missing, and error code `INVISIBLE` for a `text` element with no `style.fontSize` and no theme `style.font`, since each of these blanks the whole published page or renders invisible.
- `validate_page` now raises `NOT_RENDERED` for a `custom-layout` placed inside a `grid-product`/`slider-product` whose `specials.plugins` is missing `store_show_extra_info`, and warns with new code `WRONG_SOURCE` when `cart-droppable` is placed in a page section instead of the site's cart global source.
- `validate_page` now warns with code `LEAF_CHILDREN` when `calendar-content` is given children, since its renderer never renders them.

### Changed
- The `NOT_RENDERED` check used by `validate_page` and `get_element` now counts a type as rendered only when an HTML builder branch (or a parent builder naming it) actually produces markup, instead of any renderer branch, so a CSS-only type such as `warehouse-dataset` now correctly reports `NOT_RENDERED`.

### Fixed
- `new_element`, `build_page`, and the save-time repair pass now default a `text` element's `style.fontSize` to `16px`, a `number-step`'s `runtime.config.buttons_in_row` to `3`, a `wishlist`'s `specials.svg` to a default heart icon, and a `checkbox-group`'s `specials.options` to `[]`, since leaving any of these unset previously rendered the element invisible or blanked the whole published page.
- `new_element` and `build_page` now write the settings that roughly 25 element types (`tabs`, `menu`, `breadcrumb`, `tags`, `coupon`, `number-step`, and similar) pass through into `specials` instead of `runtime.specials`, where a page save previously discarded them.
- The save-time repair pass now adds the `store_show_extra_info` plugin to a `grid-product`/`slider-product` that contains a `custom-layout` child, since that child previously never rendered without it.

## [2.6.0] - 2026-11-19

### Added
- `validate_page` now accepts `page_id` or `page_kind` to judge a page source the same way a save would, loading that page's kind and the ids of the site's global sources (popups, cart drawer).
- `validate_page`, `build_page`, `new_section`, `update_page_element`, `update_page_elements`, and `update_page_source` now raise an error, instead of a warning, when an event's target id (or an `open_popup`/`close_popup`'s `popup_id`) is found on no page section, popup, or global source, and raise a new `BINDING_SCOPE` error when a `product`/`post`/`blog`/`order` record binding sits outside its repeater on a page of another kind.
- `list_events` now documents six renderer-only actions (`open_product`, `open_webcake_page`, `buy_it_now`, `search_keyword`, `auto_fill_value_promotion`, `none`) and six tracking actions (`fb_tracking`, `fb_custom_tracking`, `tiktok_tracking`, `gg_conversion_tracking`, `gg_custom_event_tracking`, `chat_gpt_tracking`) that the renderer adds itself from an element's tracking `specials`; `validate_page` now warns when one of those six tracking actions is placed directly in `events` instead.
- `list_bindings` now documents the `product_item` dataset (a card's own product inside a `custom-layout` or `product-overlay` repeater, as opposed to the page's `product`) and the `warehouse` dataset (a stock row in a warehouse list), plus 11 additional fields the renderer reads on the `blog`, `cart_item`, `customer`, `order`, `product`, and `promotion_item` datasets.
- `new_element` and `build_page` can now create the `id-number` element type (a CCCD / citizen ID field), which is also now treated as a form field that must sit inside a `form`.
- `get_element` now returns a real one-line summary, read from the published renderer and editor code, for 92 element types that previously only showed a generic placeholder.

### Changed
- `get_element`'s `keys[].rendered`/`no_effect` now checks whether the requested element type's own code reads a key, instead of whether any type anywhere reads it, cutting keys with an unclear effect from 17.1% down to 0.7% of all keys.

### Fixed
- A `post-overlay` or `blog-overlay` element built by `new_element`/`build_page` now defaults `specials.type` to `"post-overlay"`/`"blog-overlay"` instead of `"regular"`; a post/blog grid or slider only renders the overlay carrying that exact type, so a freshly built overlay previously never appeared.
- A `flash-sale` element now writes its settings to `specials` instead of `runtime.specials`, matching the field the published renderer actually reads.
- `get_element` documentation was corrected for several element types: `random-number`'s fields (`startNumber`/`endNumber`/`jumpNumber`, not `min`/`max`), `auto-number`'s stepped (not smooth) count, `lucky-wheel`'s real fields (`datagrid_id`, `spinCounter`, `popup_id_end`, `popup_id_turn`), `question-container`'s cloned-template behavior, `grid-blog`/`slider-blog` listing categories rather than articles, `video-dataset`'s `product::video_lesson`/`product::video_file_download` bindings, `product-overlay`'s `discount`/`regular`/`quick-view` modes, and `radio-group` acting only as a filter, not a submitted form field.

## [2.5.0] - 2026-11-19

### Added
- `build_page`, `new_section`, `update_page_element`, `update_page_elements`, `update_page_source`, page drafts, and global section/source writes now run an automatic repair pass before validating, fixing one-answer AI mistakes in place and reporting them in a new `fixed` array: an invented type name with an obvious meaning (`heading`, `div`, `img`, and similar) mapped to `text`/`container`/`image`, the unrendered type `row` swapped for `container`, missing or duplicate `id`s minted fresh, kebab-case style keys converted to camelCase, CSS properties written into `runtime.config` moved to `runtime.style`, stringified booleans and numbers (`"true"`, `"12"`) converted to their real type, and invented event actions (`navigate`, `open_url`, `scroll`, `popup`, `call`) mapped to the real action (`open_link`, `scroll_to`, `open_popup`, `phone_call`) with their fields renamed to match.
- `validate_page` now previews the same repair pass a save would apply and returns the resulting `fixed` array alongside its findings, so an agent can see what will be auto-corrected before it saves.
- `validate_page` now blocks on new error codes `IMAGE_HOST` for an image or background image hosted outside the storefront's Content-Security-Policy `img-src` allow-list, an event action unknown to both the tool catalog and the published renderer, and an event missing a required target field (such as `popup_id`, `toggle_id`, or `scroll_to_id`) that would otherwise do nothing on click.
- `validate_page` now warns with new codes `GRID_RANGE` when a child is placed past its parent's grid column or row range, `LINK_STYLE` when a link inside rich text would render blue and underlined, `PLACEHOLDER` when a `text` element still holds sample copy like "lorem ipsum" or "your heading here", and when a CSS property is written into `runtime.config` instead of `runtime.style`.

### Changed
- `validate_page`'s `UNKNOWN_TYPE`, `BAD_VALUE`, `NOT_RENDERED`, and `OUTSIDE_FORM` codes, and an unrecognized binding dataset or target, are now blocking errors instead of warnings, since each one is surely broken on the published page.
- `new_section` now only blocks a save on errors the new section itself introduces, instead of failing because of pre-existing defects elsewhere on the page, and reports those pre-existing issues separately.
- `clone_page`'s save hint now calls out when `IMAGE_HOST` blocked the save and suggests re-running with `rehost_images:true`.

## [2.4.0] - 2026-11-19

### Added
- `get_element` now returns a `relations` field describing where a type sits and what it holds on real pages, the render context it takes from or gives to its neighbours (for example a form field reading its enclosing form's style, or a card item reading the current product), and marks types the published renderer has no branch for as NOT RENDERED.
- `new_row` and `new_section`'s row builder now accept `hug:true` for content-sized (max-content) columns at every breakpoint, for a menu, filter pills, or a button group that should sit at its natural width instead of sharing equal columns.
- `new_row` and `new_section` now accept `autoRows:true` so a stack of children lays out in rows sized by their own content height instead of a fixed px minimum per child, avoiding gaps when a font or image renders shorter than expected.
- `validate_page` now warns with code `NOT_RENDERED` when a node uses a type the published renderer has no branch for (for example `collapse-item`, `current-location`, `row`), naming the type so it can be swapped for one that actually renders.
- `clone_page` now captures a source page's `<details>` element as a native `collapse` element (the summary becomes `specials.name`, the body becomes one `collapse-content` child) instead of leaving it unmapped.

### Changed
- `clone_page` now measures each row's real column count at tablet, mobile, and phone widths on the source page itself, instead of guessing a 2-column/1-column collapse, and uses those measurements as the row's responsive `collapse` breakpoints.
- `clone_page` now gives a row of small items, such as filter pills or menu entries, content-sized (`hug`) columns that keep their position when the row collapses, sizes text children to fit their words instead of a fixed width, and shrinks oversized desktop gutters at tablet and mobile widths.
- `clone_page` now keeps small pictures such as icons, logos, and avatars at their captured pixel width and centers them, instead of letting them stretch to share a column's width the way a large image does.
- `clone_page` now sizes stacked sections and containers by their content's height (`autoRows`) instead of a per-child pixel minimum, so a box no longer leaves a trailing gap when a shorter font or a shrunk mobile image renders smaller than expected.
- `validate_page`'s `BAD_PARENT` check is now derived from real page data — a type with at least 50 uses whose parents, at most three and none of them a generic container, cover at least 99.5% of its occurrences — instead of a small hand-curated table, adding relationships such as `menu-item` inside `menu`, `submenu` inside `menu-item`, `product-overlay` and `custom-layout` inside `grid-product` or `slider-product`, and form fields such as `submit-button` and `coupon` inside `form`.

### Fixed
- The `open_link` event's documented parameters had `link_target` and `link_target_url` swapped; `link_target` is now correctly documented as the URL and `link_target_url` as the window (`_self` or `_blank`).

## [2.3.0] - 2026-11-19

### Added
- New `clone_page` tool (family `clone`) turns a rendered web page into native BuilderX sections — text, image, button, form, video, and container rows — with no embed or custom code, deriving layout from the page's real measured boxes instead of its CSS (side-by-side boxes become a row with measured column widths that collapse on tablet/mobile, stacked boxes become a column).
- New `get_clone_script` tool returns the capture script `clone_page` needs when it can't open the source page itself (remote server, no local Chrome, a page behind login), for the agent to run in its own browser tool and pass back as `snapshot`.
- `clone_page` accepts `rehost_images:true` to upload every image (and SVG icons, converted to PNG) to the WebCake CDN before the clone is kept, since the storefront only renders CDN-hosted images.
- `clone_page` returns a `source_ref` (`cache:clone-N`) instead of the full page source, and `build_page`'s `source` parameter now also accepts that reference directly.

### Changed
- `ingest_html`'s description now points to `clone_page` for a faithful copy of a live page, reserving `ingest_html` for turning reference HTML (e.g. a Google Stitch/Figma/Codex export) into a structural blueprint.

### Fixed
- `validate_page` no longer raises a false `UNKNOWN_KEY` warning for the internal `__row`/`__cell` layout markers that `clone_page`-produced sections use.

## [2.2.0] - 2026-11-19

### Added
- `get_element` now returns a `keys` field with one line per specials/config key the published renderer reads — meaning, type, allowed/seen values, and default — groups a part's style keys into a single `part{Color,FontSize,…}` line, and lists keys that are stored but read by no render code under `no_effect`.
- Element schemas now also draw from two newly mined sources: `renderer-keys.generated.json` (`npm run mine-renderer`, a static read of builderx_api's `lib/qwik` and `assets/render`) records, per element type, which specials/config keys the HTML/CSS builder reads, their fallback default, and the values they're compared against; `editor-keys.generated.json` (`npm run mine-editor`) records the editor panel's label, control, and select options for each key.
- `validate_page` now warns with code `NO_EFFECT` when a node sets a specials/config key that no render code reads for that element type, since the value won't change anything on the published page.

### Changed
- `get_element` drops the `value_rules` field in favor of `keys`, and its `attributes` field no longer repeats the specials/config keys already covered there.
- `validate_page` now also enforces an allowed-values list when the editor's select options fully cover the values seen on real pages, in addition to the previously curated enum tables, raising enforced enums from 40 to 63 and key description coverage from 19% to 83%.

## [2.1.0] - 2026-11-19

### Added
- New `get_page_custom_code` and `update_page_custom_code` tools (family `site_code`) read and write custom code for ONE page — `code_custom_css`, `code_custom_javascript`, `code_before_head`, `code_before_body` in `page.settings.custom_code` — reporting the page's element `#id`s and `custom_class`es so code can target them, plus budget usage against a per-page ceiling.
- `build_page` now accepts `custom_code` and `native_gap` parameters to save per-page custom code at creation time, checked against the new page's `sections` before the page is created.
- Per-page custom code writes compile JS with `vm.Script` to catch syntax errors before saving, check CSS brace balance, warn when a referenced `#id` isn't on the page, strip a redundant `<script>` wrapper around JS, and block a write that shrinks existing code by more than half unless `allow_shrink` is set.

### Changed
- `update_page_source`'s `custom_code` parameter now writes JS into `page.settings.custom_code` (rendered on the storefront) instead of the never-rendered `page_source.custom_code` field; it is validated and guarded the same way as `update_page_custom_code`.
- `get_page_source` now returns `custom_code` from `page.settings` instead of `page.source.custom_code`, and adds a `legacy_devmode_code` hint when a page still has old, unrendered `page_source.custom_code` so it can be moved over with `update_page_custom_code`.

## [2.0.0] - 2026-11-19

### Added
- 18 new domain tools (`page`, `page_element`, `page_draft`, `compose`, `builder_ref`, `global_source`, `global_section`, `site_code`, `theme`, `product`, `product_category`, `promotion`, `order`, `blog`, `collection`, `cms_function`, `app`, `cached_result`) each cover every tool of that domain behind one call; pick the operation with the `action` parameter (the action names are the previous tool names, e.g. `compose({ action: "new_section", … })`), and pass `help:true` to get that action's full documentation and argument schema.
- `api_get` and `api_call` now redact values held under keys such as `token`, `api_key`, `secret`, `password`, and `qr_data`, and a bare `key`/`value` field on a route that issues credentials, replacing them with `"[redacted]"` instead of returning them to the model.

### Changed
- The natively loaded tool catalog shrinks from 136 to about 40 tools now that each domain's members are reached through its family tool; `invoke_tool` and the server's startup instructions still accept and document every previous tool name as an `action`.
- 139 tools that only wrapped a single read or write route were removed; calling one of their old names through `invoke_tool` now points to the matching `api_get`/`api_call` call instead of failing, and `api_call` no longer refuses a write to one of those routes since no dedicated tool remains to guard it.
- The `affiliate`, `catalog-extras`, `media`, and `sale-channels` tool groups were removed from `list_tool_groups`; their routes stay reachable through `api_find` / `api_get` / `api_call`.
- The server's startup instructions and the web guide's advanced-user tool list now describe the domain/action tool structure and point to `api_find` / `api_get` / `api_call` for anything without a dedicated tool.

### Fixed
- The generated `api_find`/`api_get`/`api_call` route catalog is now built only from the backend's `master` branch (675 routes) and records which branch/commit it came from, warning on any other branch; the previous catalog had accidentally included about 100 routes that only exist on a backend feature branch and not in production.

## [1.42.0] - 2026-11-19

### Added
- New `api_find`, `api_get`, and `api_call` tools expose the full WebCake backend API that the storefront token can reach (775 operations), including 552 routes that previously had no dedicated tool; `api_find` searches by keyword and returns a call sheet, `api_get` runs a read-only operation, and `api_call` runs any operation with writes defaulting to a dry run that shows what would be sent.
- `get_element` now returns `value_rules` (the allowed values `validate_page` enforces, values seen on real pages, and non-string value types for each key) and `parents` (the containers an element must sit inside), plus a `did_you_mean` suggestion when the requested type is misspelled.

### Changed
- `validate_page` now checks every element against a schema built from real published pages, catching invented or misspelled keys with fix suggestions (for example `content` → `specials.text`, `href` → the `open_link` event, `colour` → `color`), CSS misplaced in `runtime.config`, non-kebab-case style properties, wrong value types, values outside the allowed list, swiper slides placed outside a `swiper`, form fields placed outside a `form`, and misspelled element type names.
- `validate_page`'s errors and warnings are now formatted as `[CODE] #id (type) where: problem → fix`, repeated warnings are collapsed per code, and the result adds a `summary.by_code` count.
- Every native tool, and `invoke_tool`, now refuses an argument that isn't part of the tool's own schema instead of silently dropping it.
- `api_call` refuses a write to a route already covered by a dedicated tool, naming that tool, refuses irreversible account operations such as deleting a site or transferring ownership, and reports which WebCake permission a 403 response is missing.

## [1.41.0] - 2026-11-19

### Changed
- When a session token expires in stdio mode, multiple IDE windows/processes on the same machine now coordinate through a shared lock so only one opens the browser Connect page; the others wait and pick up the token it saves instead of each opening their own tab.
- The remote server now marks an expired or rejected WebCake token dead across every running instance (Redis flag plus revoking its wrapping OAuth tokens in the shared store) instead of only in the process that saw the rejection, so all instances consistently send the client back to Connect.
- The remote server's saved site and confirm-mode preference are now stored per account (Postgres, falling back to Redis or in-memory) instead of in the server's own local config file, so concurrent users of the same remote instance no longer share or overwrite each other's selected site and confirm mode.

### Fixed
- The remote server now responds with 404 instead of a generic 400 error when a request carries an unknown or expired `mcp-session-id`, so MCP clients re-initialize automatically instead of getting stuck.

## [1.40.0] - 2026-11-19

### Added
- The stdio server now reopens the browser Connect page automatically when the session token expires or the backend rejects it with a 401, then retries the failed tool call once with the renewed token.
- The remote server now answers an expired or rejected WebCake token with a 401 and a `WWW-Authenticate` header instead of a generic auth error, so MCP clients know to reopen Connect themselves.

### Fixed
- A `WEBCAKE_TOKEN` environment variable left pointing at an expired token no longer shadows a fresher token saved by a later `login`/Connect.
- The remote server now lets a freshly renewed OAuth Bearer token override a stale `?token=`/`x-webcake-jwt` query value, and applies it to an already-open MCP session in place instead of requiring a new one.
- OAuth token refresh and access-token resolution now reject a WebCake JWT that is expired or has been marked dead instead of reissuing it, so a dead session forces a full reconnect rather than repeatedly failing silently.

## [1.39.0] - 2026-11-13

### Added
- New `preview_page` tool screenshots the saved (unpublished) draft at desktop and mobile widths through the editor's own preview host, so a page can be reviewed and fixed with `update_page_element`/`update_page_elements` before `publish_site`.
- `publish_site`'s `dry_run` now runs a preflight that checks every saved page with `validate_page`, the site's script/CSS usage against the code budget ceiling, and breakpoint coverage; a real publish is blocked while any preflight error remains.
- `publish_site` now fetches the live homepage after publishing and reports `success:false` with the concrete problem (e.g. an empty breakpoint list) if the site is still broken, instead of trusting the publish API's response alone.
- `validate_page`, and therefore `build_page`, `new_section`, `update_page_source`, `update_page_element(s)`, and `update_global_source_element(s)`, now also catches shapes that blank the live page or the editor: null entries in `children`, non-object `specials`/breakpoint objects, breakpoints missing `style`/`config`, invalid `widthUnit`, empty constraints, and malformed `columns`/`rows`/`grid` values.

### Changed
- `build_page`, `new_section`, `update_page_source`, and `create_page` now re-save through the same pipeline the editor uses: every write rebuilds the page's compiled CSS, propagates header/footer edits to every page that embeds them (only when that write actually changed them), and sends the cart drawer and popups along with the save so they go live with their own CSS instead of being dropped.
- `create_page` now seeds a new page with one blank grid section, matching what the editor creates, instead of an empty `sections` array.
- `update_page` no longer fails with a server error when renaming a page that has no `seo.title` yet; it stamps the editor's default title first.
- `update_page_element(s)` and `update_global_source_element(s)` now write `style`/`config` into the page's per-breakpoint keys the same way the editor does (previously written to a `node.style` the renderer ignores), and accept both `font-size` and `fontSize` spellings.
- Site custom code already past the script/CSS ceiling can no longer grow by any amount on a single write; only shrinking or swapping code is allowed, closing a path that let a site's CSS ratchet up past the ceiling in small increments and then fail to publish.
- `build_page`/`new_section`-generated sections now use the site's actual default grid, `specials.element_async` is now set automatically on a node whenever its breakpoints actually diverge, carousel children are laid out in a row like the editor, and empty `container`/`form`/`popup` elements get a 1x1 grid instead of a zero-height one.
- `delete_page` now also removes the deleted page from every global section's page list, matching the editor's own delete behavior.
- `get_build_guide`'s build workflow now ends with `preview_page` before `publish_site`, and documents that a contact/lead/newsletter form must use `specials.type: "subscribe"` rather than being left untyped.

### Fixed
- The web guide landing page's 3D "how it works" diagram no longer flashes its labels in the corner before they animate into place while three.js loads.

## [1.38.0] - 2026-11-05

### Changed
- The `install` command no longer asks any questions: it opens the prod browser connect page and configures every AI app it detects on the machine (Claude Desktop, Claude Code, Cursor, Windsurf, Augment/VS Code, Codex, Antigravity, Gemini CLI, Cline, Kiro, OpenCode); the old step-by-step wizard (environment choice, browser login or pasted token, IDE picklist) is now opt-in via `--dev`.
- `install` now writes the VS Code / Augment config under the `servers` key with `type: "stdio"` instead of `mcpServers`, matching the key VS Code actually reads.
- `install` now runs `claude mcp add` with `--scope user` so the server is registered for the account instead of only the directory the command was run from.
- `install` now backs up an IDE config file before modifying it (`<file>.webcake-storefront-mcp-backup`) and skips the write entirely when the generated content is unchanged.
- `install` no longer stops configuring the remaining IDEs when one of them fails; it reports that app as skipped and continues.
- `uninstall` now also removes the server entry from the legacy `~/.vscode/mcp.json` location and from both the `mcpServers` and `servers` keys of a config file.
- The web guide landing page's "how it works" section is now an interactive 3D diagram (user → AI assistant → WebCake MCP → your store) built with three.js, loaded lazily only when the section scrolls into view and falling back to a plain step list if it fails to load.
- The web guide landing page's install instructions now describe clicking "Connect" on the page opened by the install command instead of picking an IDE from a prompt.
- The web guide landing page's text contrast was raised across light/dark themes and desktop/mobile to meet a 4.5:1 contrast ratio.

### Fixed
- `login` no longer reuses a previously saved staging `api_url` when opening the prod connect page, which could pair a prod login attempt with a stale staging API base.
- The web guide landing page's install-steps command block no longer overflows horizontally on mobile.

## [1.37.0] - 2026-11-04

### Added
- A new native-first guide is now injected into `get_build_guide`'s build guide, `get_http_function`'s and `get_site_custom_code`'s custom-code guide, and the server's startup instructions: a priority order (native element → element settings → existing app → CMS app with a small glue script → third-party snippet), a need-to-element lookup table, and site/page code budgets.
- `update_site_custom_code`, `append_site_custom_code`, and `update_page_source`'s `custom_code` now accept a `native_gap` parameter to justify custom code that is over budget or looks like UI/data, and every code- or source-writing tool (`update_site_custom_code`, `update_page_source`, `update_page_element`, `batch_update_page_elements`, `update_global_source`, `update_global_source_element`, `batch_update_global_source_elements`) accepts `allow_shrink` to intentionally shrink content once native elements replace oversized code.
- `get_site_custom_code`'s all-fields read now includes a `_budget` field reporting script/CSS usage against the site code budget.

### Changed
- `update_site_custom_code` and `append_site_custom_code` now refuse code that crosses the site script/CSS budget or smells like UI or data embedded in code (HTML tags, DOM-building calls, JSON object literals, a whole pasted HTML document, excessive `!important`), unless `native_gap` explains why no native element or app covers the need.
- `validate_page`, and therefore `add_section` and `update_page_source`, now also rejects text elements holding placeholder JSON meant to be filled by a script and caps total `custom_css` plus embed code per page or global source, while only evaluating what a save newly adds so edits to already-oversized legacy pages or sites can still land.
- `update_page_content` and `update_global_source_contents` now reject translations whose `text` field is placeholder JSON instead of real copy.
- `update_site_settings` now refuses to change the `code_before_head`, `code_before_body`, `code_custom_javascript`, or `code_custom_css` fields directly, pointing callers to `update_site_custom_code` where the native-first checks apply.
- The whole-document detection behind `validate_page` and `update_page_source` now also inspects a `googlemap` element's `specials.iframe`, not just an `embed` node's `specials.htmlCode`.
- Every element's `custom_class`/`custom_css` field descriptions now point agents to `runtime.style`/`runtime.config` first.
- The `get_http_function` guide now correctly points at `edit_http_function` (action `"add"`/`"replace_function"`) to deploy a function, instead of `update_http_function`, which replaces the whole file.

### Fixed
- `set_image_alts` now rejects an `alt_path` that doesn't actually point to an alt field instead of silently overwriting an unrelated element property.

## [1.36.2] - 2026-10-29

### Fixed
- `publish_site`, `create_global_section`, `delete_global_section`, `update_site_custom_code`, and `append_site_custom_code` now fail with a clear error instead of silently saving empty site settings when the current settings can't be read or parsed.
- These same writes now guarantee `settings.breakpoints` is always a valid object before saving, falling back to the default breakpoints when it is missing or malformed, since an empty/missing value previously made the backend compile CSS without media queries.

## [1.36.1] - 2026-10-27

### Changed
- `get_build_guide` and the `ingest_html` tool description now state that `embed` is a last resort: build everything native elements can with `new_section`, and use `embed` only for the one piece no element can do (third-party widget, tracking snippet, custom animation).

### Fixed
- `validate_page` and `update_page_source` now reject a page when an `embed` node's `specials.htmlCode` holds a whole HTML document (`<!doctype`/`<html`/`<body`), which previously saved as a sandboxed, fixed-height iframe that Google can't index, whose links can't navigate the site, and whose forms never reach WebCake.
- `validate_page` now warns when an `embed` node's `specials.htmlCode` contains a `<form>` or a site-relative link (`href="/…"`), since neither works from inside the embed's sandboxed iframe and should be rebuilt with native elements.

## [1.36.0] - 2026-10-22

### Added
- New `invoke_read_tool` runs any read-only on-demand tool (`list_*`/`get_*`/`search_*`, i.e. tools with `readOnlyHint`) by name through the gateway, so clients that require manual approval for `invoke_tool` can auto-allow lookups instead of prompting on every read.

### Changed
- `list_promotions` now walks every page of results (up to 2000 rows) instead of returning only the first page, and each row carries `pos_id` (non-null means synced with POS); the response adds a `summary` with `total`, `linked_pos`, `not_linked_pos`, and `activated` counts, and drops the per-row `coupon_info` (use `get_promotion` for full rules).
- `search_promotions` likewise searches across every page, filters `term` and `is_activated` server-side while applying `type`/`status` locally, and no longer accepts `page`/`limit` parameters.
- `list_apps` now returns `installed[]` (`id`, `type`, `name`, `enabled`) and `not_installed[]` (app names) instead of a single `apps[]` array, and no longer returns app `settings`, which could expose provider keys such as Zalo.
- Tool-discovery instructions and the `search_tools`/`list_tool_groups` guidance now point read-only lookups at `invoke_read_tool` instead of `invoke_tool`.

### Fixed
- API requests no longer hang indefinitely when the response body stalls after headers arrive; the request timeout now covers the body read as well as the initial response.

## [1.35.0] - 2026-10-22

### Added
- New `get_site_subscription` tool reads a site's plan (current/default site): `plan_name`, `status` (`active` | `expired` | `pending_payment` | `none`), `expired_at`, `days_left`, the 15-day grace window, and a purchase history with payment secrets stripped.
- New `count_my_sites` tool counts the account's personal sites: active, deleted (trash), active by plan with a per-plan breakdown, no plan, expired, pending payment, and sites on a verified custom domain (reports `checked/total` past `max_sites`).
- New `list_plans` tool lists the plan catalog.

### Changed
- `list_my_sites` accepts `filter` (`all` | `removed`) and returns `status`, `slug`, `published_at` and `has_custom_domain` per site.
- `list_my_sites` now returns the primary custom domain (`primary_domain.domain`) as `domain` and adds `custom_domain_verified`.
- `list_apps` now reads the app list from `apps`, then `data.apps`, then `data` (if an array), and includes `is_active` on each app since the backend uses `is_active`/`is_removed` rather than `status`.

## [Unreleased]

### Added
- New `get_site_subscription` tool reads a site's plan (current/default site): `plan_name`, `status` (`active` | `expired` | `pending_payment` | `none`), `expired_at`, `days_left`, the 15-day grace window, and a purchase history with payment secrets stripped.
- New `count_my_sites` tool counts the account's personal sites: active, deleted (trash), active by plan with a per-plan breakdown, no plan, expired, pending payment, and sites on a verified custom domain (reports `checked/total` past `max_sites`).
- New `list_plans` tool lists the plan catalog.

### Changed
- `list_my_sites` accepts `filter` (`all` | `removed`) and returns `status`, `slug`, `published_at` and `has_custom_domain` per site.
- `list_my_sites` now returns the primary custom domain (`primary_domain.domain`) as `domain` and adds `custom_domain_verified`.
- `list_apps` now reads the app list from `apps`, then `data.apps`, then `data` (if an array), and includes `is_active` on each app since the backend uses `is_active`/`is_removed` rather than `status`.

## [1.34.1] - 2026-10-14

### Fixed
- `validate_page`'s "not a container" warning now only fires for true leaf elements (`text`, `image`, `button`, inputs, datasets, etc.); container-like elements such as `swiper`, `grid-product`, `post-list`, and `member-bar` no longer wrongly warn when they have children, even though their factories create none by default.
- `build_page`, `add_section`, and other site-breakpoint-aware writes now treat the open-ended (widest) site breakpoint as the desktop view, so a site defined with a single breakpoint no longer has the phone layout applied everywhere.
- A failed site-breakpoint lookup is no longer cached, so the next page save retries it instead of permanently falling back to the standard breakpoints.

## [1.34.0] - 2026-10-14

### Added
- New `list_section_templates` tool browses the designer-made section template library (categories, search by `term`, thumbnails) for starting a section from a ready-made block.
- `add_section` accepts a `template: { category_id, id }` parameter to insert a library section (from `list_section_templates`) instead of only a hand-built `section`.
- New BuilderX elements `wishlist-container`, `wishlist-item`, and `wishlist-empty` for building wishlist pages, with a new `wishlist_item` binding dataset (`product_name`, `product_price`, `product_original_price`, `product_image`, `product_short_description`).
- New BuilderX elements `otp-method` and `list-courses`.
- 13 new event actions matching the editor's own set (`filter`, `change_language`, `change_text_style`, `open_product_link`, `add_bonus_product_to_cart`, `send_botcake_mess`, `delete_customer_address`, `course_submit`, `auto_next_track`, `play_video`, `close_search_droppable`, `bold`, `create_article`), each with its real required/optional fields.
- `validate_page` now warns when a top-level node isn't a section, when children are placed on a non-container element, when a submit button sits outside a form, and when a `wishlist_item` binding sits outside a `wishlist-item`.
- `get_site_info` now returns `preview_img`, the latest homepage screenshots (desktop and mobile); `publish_site` responses note when a fresh set becomes available.

### Changed
- `build_page`, `add_section`, global section writes, and `commit_page_draft` now read the site's custom breakpoints and remap the generated `bp1`-`bp4` styles onto them, so pages render correctly on sites that don't use the standard four breakpoints.
- `validate_page`'s event-target checks now validate list-valued target fields (e.g. `filter`'s `filters`), not only single element ids.
- `get_build_guide` documents motion (`runtime.config.animation`, animated-word `<span>` markup, hover duration) and typography presets (`var(--font_N)`), and clarifies that sticky/pinned positioning applies to text, image, button, shape, and container elements, not only sections.
- The `wishlist` element's docs now clarify it has no built-in click behavior and needs an `open_page` event wired to the wishlist page.

## [1.33.2] - 2026-10-14

### Added
- `list_orders` responses now include a `status_name` field alongside the numeric `status`.
- `list_page_contents` accepts an optional `language_code` (together with `page_id`) to read a single page's translation content map directly, instead of only listing.

### Changed
- `list_orders`'s `status` filter now documents the real backend status enum (`new`, `submitted`, `shipped`, `delivered`, `returning`, `returned`, `canceled`, `removed`, `packing`, `pending`, `waiting`, `wait_print`, `printed`, `part_returned`, `received_money`, `wait_submit`, `ordered`, `draft`, `blocked`) instead of invented codes, and clarifies that omitting it (or passing `-1`) returns all orders except `removed`/`blocked`.
- `get_build_guide` and the `section` element docs now describe `runtime.config.position` (`sticky` vs `pinned`) with accurate `stickyPosition`/`stickyTop`/`stickyBottom` and `fixedPosition`/`fixedTop`/`fixedLeft`/`fixedRight`/`fixedBottom` semantics, replacing the previous `stickyPosition`-only description.
- The `popup` element docs and `get_build_guide` now document the real auto-open trigger fields in `specials` (`openPopupAction`, `timeOpenPopup`, `target`, `page_ids`, `countOpenPopup`) instead of invented trigger names.

### Fixed
- `find_customer` and `send_mail` no longer fail with 401 Unauthorized: their underlying `cms_function` routes now authenticate with the site's CMS admin token instead of the session JWT.
- `update_page_content` now writes through the correct multilingual update endpoint instead of a read-only one, so translation edits actually persist.
- `update_page_content`'s data-loss safeguard now compares against the real existing content for the given `page_id` and `language_code`, instead of a listing call whose `page_id` filter was ignored by the backend.
- `cart-icon` elements created via `new_element`/`build_page` now get a default click → `open_cart` event, so a built cart icon opens the cart instead of doing nothing.

### Removed
- `sync_sitemap` and `rebuild_sitemap` tools: the backend routes were deleted, as sitemaps are now built automatically at render time.

## [1.33.1] - 2026-10-14

### Changed
- `create_product`, `create_product_category`, `create_blog_category`, and `create_article` no longer accept a `seo` parameter; set SEO afterwards with `update_product`, `update_product_category`, `update_blog_category`, or `update_article` respectively, as each create tool's description now points out.

## [1.33.0] - 2026-10-14

### Added
- Every tool, whether registered natively or reached through the search gateway (`search_tools`/`invoke_tool`/`list_tool_groups`), now reports `readOnlyHint` and `destructiveHint` annotations derived from its name's verb prefix (e.g. `list_`/`get_`/`search_`/`validate_` tools are marked read-only, `delete_`/`remove_`/`uninstall_` tools are marked destructive), so MCP clients can auto-allow reads and warn before destructive calls.
- New on-demand `image_seo` tool group ("Image alt / SEO audit") bundles `scan_unique_images`, `read_image`, `read_images`, `list_image_elements`, `fetch_images_for_alt_fill`, and `set_image_alts`, discoverable via `list_tool_groups` and reachable through `search_tools` + `invoke_tool`.

### Changed
- `scan_unique_images`, `read_image`, `read_images`, `list_image_elements`, `fetch_images_for_alt_fill`, and `set_image_alts` are no longer part of the always-loaded `web` group; they now load on demand under the new `image_seo` group (via `WEBCAKE_TOOLS` or `search_tools`/`invoke_tool`), trimming the native tool count by default.

## [1.32.0] - 2026-10-14

### Changed
- The server now serves a raster PNG icon (`/favicon.ico`, `/favicon.png`, `/icon.png`, `/apple-touch-icon.png`) alongside the existing SVG favicon, and advertises `title`, `websiteUrl`, and `icons` in its MCP `serverInfo`, so clients that skip SVG favicons (e.g. the claude.ai connector list, which falls back to a generic globe) show the WebCake brand logo instead.

## [1.31.13] - 2026-10-09

### Added
- `create_product`, `update_product`, `create_product_category`, `update_product_category`, and `create_blog_category` accept a new `seo` object to write `meta_tags`, mirroring the article SEO schema (`page_title`, `meta_description`, `page_keywords`, `og_title`, `og_description`, `og_image`).
- The shared article/product `seo` object gains advanced fields: `canonical`, `og_site_name`, `og_type`, `og_url`, `robots`, `structured_data` (JSON-LD), `custom_tags`, and `remove_tags`.
- `create_page`, `update_page`, `build_page`, and `commit_page_draft`'s page `seo` object gains advanced fields: `thumbnail_alt`, `author`, `canonical`, `og_site_name`, `og_type`, `og_url`, `robots`, `markups` (structured data), `site_name_markup`, and `hidden_meta_tags`.
- New `update_blog_category` tool updates a blog category's name, description, image, slug, and `seo`.
- New `set_translation_seo` tool sets the `meta_tags` of a product, article, product category, or blog category translation in a target language, without touching the translated name, slug, or content.

### Changed
- `update_product` now applies a passed `seo` object even when no other product field changes (previously required at least one non-`seo` field).
- `update_page` now takes explicit `seo` (merged into `settings.seo`) and `settings` (merged into the page's existing settings) parameters instead of forwarding a flat params object straight to the backend.
- `create_appointment_calendar` now requires `assignee_id` and `appointment_address_id` (previously optional), since a calendar is always one employee's schedule at one address; its description now points to `duplicate_appointment_calendars` for copying hours across staff.
- `create_appointment_calendar` and `update_appointment_calendar` validate `config_weekdays` (weekday key, `is_active`, up to 3 `{start_time,end_time}` ranges) and `config_days` (date, up to 3 ranges) against a strict schema, normalize weekday ordering to monday through sunday, and assign ids to date overrides, instead of accepting arbitrary records.
- `create_appointment_calendar` now defaults `config_weekdays` to every day 08:00-23:00 (split into three ranges) when omitted, matching the dashboard's default hours, instead of leaving weekly hours unset.

### Fixed
- `update_page`, `create_page`, `build_page`, and `commit_page_draft` no longer wipe a page's existing `settings` (e.g. `page_mask`, `seo`) when changing only the slug, name, or homepage flag: they now read the page's current settings and resend them merged with the requested changes, instead of letting the backend replace `settings` with `null`.
- `create_page`, `build_page`, and `commit_page_draft` now report a `warning` in the response when applying the slug, homepage flag, or `seo` after page creation fails, instead of silently discarding the error.

## [1.31.12] - 2026-10-09

### Added
- `create_article` and `update_article` accept a new `seo` object (`page_title`, `meta_description`, `page_keywords`, `og_title`, `og_description`, `og_image`) that writes the same `meta_tags` fields as the dashboard's SEO panels; on `update_article`, passing `""` for a field clears it while other existing SEO tags are kept.

## [1.31.11] - 2026-09-11

### Changed
- `create_site` and `create_site_from_template` now stamp the new site with `by_ai: "mcp"` (persisted to the backend `sites.by_ai` column), extending the existing page-level AI-authorship marker to sites.

## [1.31.10] - 2026-09-08

### Added
- `list_articles` accepts a `term` parameter to search articles by title or slug, and its response now includes `page` and `limit` alongside `total`.
- `update_article` accepts new fields: `images` (cover/gallery URLs), `remove_category_ids` (unfile from categories), `tags` (article tag IDs), and `published_at` (sets the publish/render date).
- `delete_article` accepts `ids` to delete several articles in one call, in addition to the existing single `id`.

### Changed
- `list_articles` filtered by `category_id` now uses a dedicated per-category endpoint, which is a public view and therefore excludes hidden and future-scheduled posts.
- `update_article` applies changes as an ordered sequence of commands (renaming before applying a custom slug) so a title change and a custom slug can be sent in the same call without the slug being overwritten.

### Fixed
- `list_articles`, `get_article`, `update_article`, and `delete_article` no longer fail with 401 Unauthorized: they now call the dashboard blog API (authenticated with the same session token as the builder) and the public article-detail route, instead of the CMS-admin-only routes that a storefront session token could never authenticate against.
- `create_site`'s seeded-article cleanup now bulk-deletes in a single request instead of deleting one at a time, so a single failed delete no longer leaves the rest of the seeded articles behind.

## [1.31.9] - 2026-09-07

### Added
- Pages created by `create_page`, `build_page`, and `commit_page_draft` are now stamped with `by_ai: "mcp"` (persisted to the backend `pages.by_ai` column) so the builder can flag AI-authored pages.

### Changed
- `create_page`, `build_page`, `start_page_draft`, and `commit_page_draft` now check for an existing page before creating one: a duplicate `main` (homepage), `error`, or `maintain` page, or a `slug` already used on the site, is refused with the conflicting `existing_page` id so you edit that page in place (`replace_page_source` / `add_section` / `update_page`) instead of creating a shadow duplicate; `dry_run` calls report `blocked: true` with the same conflict detail. Only `custom` pages remain unlimited.
- `get_build_guide` documents the one-page-per-site rule for the `main`, `error`, and `maintain` page types, and clarifies that `store`, `member`, `blog`, and `custom` pages are instead kept unique by `slug`.

## [1.31.8] - 2026-06-29

### Fixed
- Elements placed by `new_section`, `new_row`, and `build_page` that fill their grid cell (text, image, container, columns, repeaters) now receive `constraintX: ["left","right"]` (stretch) instead of `["centerLeft"]` (center), so sibling elements line up edge-to-edge rather than snapping to content width and floating (the "cắn left-top / không thẳng hàng" alignment bug).
- `buildElement` now backfills `opts.config` and `opts.style` into `runtime` for factories that silently ignored them (e.g. `createContainer`, `createMenu`), fixing cases where `config.isHidden` was dropped and a mobile-only nav bar would remain visible on desktop.

### Changed
- The `button` factory now defaults to content-width (`widthUnit: "auto"`) with 28 px horizontal padding and a centred label instead of a fixed 142 px wide bar, so standalone CTAs size to their text rather than stretching edge-to-edge.
- The `submit-button` factory now defaults to 48 px height with 24 px horizontal padding and a centred label so form submit buttons no longer render as unstyled slivers.
- `build_page`, `new_section`, and `new_row` now auto-scale large fonts (fontSize ≥ 22 px, approximately 0.86× on tablet and 0.72× on mobile) and tall images (height > 320 px) on smaller breakpoints by default; an explicit `responsive` diff on a node still wins.
- `new_element` (and `buildElement` internally) now accepts `opts.align` (`"left"` | `"center"` | `"right"` | `"fill"`) on any element type; `"fill"` sets `constraintX: ["left","right"]` plus `widthUnit: "%"` / `relWidth: 100` so the element spans its column.
- `get_build_guide` is updated with: the grid-cell alignment rule (stretch vs. center, when each applies), button sizing and `opts.align` usage, auto-responsive scaling defaults, and a verified two-nav `isHidden`-swap pattern for building a reliable mobile menubar.

## [1.31.7] - 2026-06-26

### Fixed
- `build_page`, `create_page`, `update_page`, and `commit_page_draft` now strip a leading `/` from `slug` before saving; a slug like `/cart` would previously 404 on the storefront because it matches the bare path segment only.
- Sections built by `new_section` and `build_page` now apply vertical padding via top and bottom spacer grid rows in `runtime.config` instead of CSS `paddingTop`/`paddingBottom`, which the storefront renderer ignores on sections.
- Child elements placed by `new_section` and `new_row` now default to `widthUnit:"%"` and `relWidth:100` in their `runtime.config`, eliminating the invalid `width: %;` that caused elements to render with zero width.
- `create_product` now expands attribute axes into a cartesian product of variations, each carrying the correct `fields` entries with unique `id`s, so the storefront variation selector has values to display; `product_attributes` now also includes an `id` and a `keyword` list (with `keyValue` and `value` per entry) as required by the selector.

## [1.31.6] - 2026-06-26

### Removed
- `scaffold_store_pages`, `scaffold_global_sections`, and `scaffold_popup` tools are removed; pages are now composed free-form from elements using `new_section`, `new_element`, `new_row`, and `build_page`.

### Added
- New `get_page_schema` tool returns the authoritative JSON Schema (Draft 2020-12) for the CSS-grid page source, documenting the structural contract for every page node.
- Six new page-draft tools (`start_page_draft`, `add_draft_section`, `get_page_draft`, `list_page_drafts`, `commit_page_draft`, `clear_page_draft`) enable building large pages section-by-section into a local cache (Redis when `REDIS_URL` or `WEBCAKE_REDIS_URL` is set, otherwise in-memory) and committing them to the backend incrementally and resumably, avoiding 15-second request timeouts.

### Changed
- `create_site` now auto-clears seeded sample products, non-default categories, and articles on site creation so the new site starts empty and on-theme; opt out with `keep_seed:true`, and the result reports `seed_cleared` counts.
- `get_build_guide` is rewritten with a "DESIGN SYSTEM" section covering palette, type-scale, 8px spacing grid, contrast rules (CTA buttons must use `var(--color_24)` with a white label; `var(--color_20)` is too pale for white text on any theme), hero image rules (build a real full-width image element, not a CSS `background` shorthand), and product-image requirements (product-level images, not variation-only).
- `new_element`, `new_section`, `new_row`, and `build_page` now accept a `responsive` option with sparse per-breakpoint `style`/`config` overrides that cascade waterfall (bp1→bp4) so each smaller breakpoint inherits the resolved larger one and applies only its own diff.

### Fixed
- `publish_site` now sends all saved pages (with `source`, `id`, `type`, `slug`, `is_homepage`, and `settings`) and a `changes` map to the publish endpoint, so the storefront actually goes live instead of remaining on the "no interface" error page.
- `publish_site` now includes the site's live `domain` in the publish request body, preventing published sites from expiring on the preview URL instead of resolving to the live domain.
- The page schema used by `validate_page` and `get_page_schema` now accepts `runtime.specials` and relaxes `heightUnit` validation to match the actual factory node shape.

## [1.31.5] - 2026-06-26

### Added
- Column definitions accepted by `create_collection` and `update_collection_columns` now support five new optional fields: `note` (help text for the column), `default` (default value), `reference` (referenced `table_name` or system entity for `reference`-type columns), `reference_type` (`"system"` or `"collection"`), and `date_default_type` (`"empty"`, `"added"`, or `"specific"` for `date`/`naive_datetime` columns).

### Fixed
- The `type` field in column definitions for `create_collection` and `update_collection_columns` now enumerates all 20 editor-supported types (`text`, `rich_text`, `url`, `integer`, `float`, `decimal`, `boolean`, `reference`, `color`, `image`, `media_gallery`, `video`, `audio`, `document`, `date`, `naive_datetime`, `time`, `address`, `object`, `array`) instead of the outdated 9-type subset that included backend-internal aliases (`string`, `binary_id`, `map`).
- The MCP server now reports its version from `package.json` at runtime instead of the stale hardcoded `"1.0.0"`.

## [1.31.4] - 2026-06-26

### Added
- The guide returned by `get_http_function` and `get_site_custom_code` now includes a verified end-to-end "Custom data TABLES (collections)" section documenting the complete workflow: create a table and its columns with `create_collection` and `update_collection_columns`, read rows directly with `query_collection_records`, and write rows from an HTTP function via the webcake-data SDK (`db.model(table).create`, `updateOne`, `deleteMany`, `find`); the section notes that record writes have no direct dashboard API and must be deployed with `update_http_function` then invoked with `run_function`, and that `debug_function` requires the function to be deployed first.

## [1.31.3] - 2026-06-26

### Added
- New `update_collection_columns` tool reads the current collection schema and PATCHes it with the system columns plus the provided custom columns, enabling safe column management without accidentally dropping existing fields.
- New `delete_collection` tool permanently removes a collection (table) and all its records by `collection_id`.

### Changed
- `create_collection` now accepts an optional `table_name` (snake_case, distinct from the display `name`) and a `columns` array of custom field definitions; it creates the bare table first, then applies columns in a second PATCH call, matching the verified backend flow.
- `create_collection` description now explicitly documents that record writes must go through an HTTP function using the webcake-data SDK (`db.model(table).create({...})`), since no direct dashboard record-insert API exists; `get_http_function` is surfaced as the guide reference.

### Fixed
- `create_collection` previously sent the `schema` array in the create body, which caused a 500 error from the backend; custom columns are now added via a follow-up `PATCH` after the table is created.

### Removed
- `insert_collection_record`, `update_collection_record`, and `delete_collection_record` are removed because the dashboard record-write endpoint returns 422 unconditionally on every call regardless of payload; record writes must be performed via an HTTP function using the webcake-data SDK.

## [1.31.2] - 2026-06-26

### Changed
- The `HTTP_FUNCTION_GUIDE` embedded in `get_http_function` and `get_site_custom_code` now includes a "Common patterns" section with battle-tested production recipes: find-or-create, upsert with `{ new: true }` read-back, count-then-denormalize, multi-table ordered writes with an audit/history row, soft delete via status field, reference-id helpers (`toId`/`toNumber`), numeric status enums, and the auth-guard + `try/catch { mess }` return convention.
- The `@webcake/*` module section in the same guide now explicitly notes that these modules run inside the function sandbox (authenticated via `global.token`) and can therefore reach `/cms_function` endpoints that the dashboard JWT cannot; `@webcake/customer` documentation now lists the returned object's fields (`id`, `name`, `avatar`, `email`, `phone_number`), the always-check-`customer?.id` rule, and a typical lookup-by-anything helper (code → phone → email → id); the `@webcake/promotion` `addBonus` entry now includes a concrete example call.

## [1.31.1] - 2026-06-26

### Fixed
- The `webcake-data` SDK reference embedded in `get_http_function` and `get_site_custom_code` now documents the correct Mongoose-document API: filters are plain MongoDB-style objects (e.g. `{ status: { $in: [0, 1, 2] } }`) instead of the `.where().gte()` QueryBuilder pattern; chains are directly awaitable with no `.exec()`; `.select()` takes an array of field names; `.populate({ field, select:[...] })` resolves a reference field to its related object; the write API documents `findOneAndUpdate(filter, update, { new: true })`, `updateOne`, `updateMany`, and `deleteMany`; and the example is rewritten to a real production pattern with `db` and models declared at module top, `request.customer?.id` for auth, `request.params` for inputs, and `{ mess: "OK", ...data }` as the return convention.

## [1.31.0] - 2026-06-26

### Added
- New `create_collection` tool creates a custom data table by accepting a `name` and a `schema` array of field definitions (with types such as `string`, `integer`, `naive_datetime`, `map`, etc.); the backend automatically adds `id`, `inserted_at`, and `updated_at`.
- New `insert_collection_record` tool inserts a record into a collection by accepting a `table_name` and a `record` field-value object matching the table schema.
- New `update_collection_record` tool updates a collection record by `record_id`, accepting only the changed fields in `record`.
- New `delete_collection_record` tool deletes a collection record by `record_id`.

### Changed
- `query_collection_records` now accepts an optional `where` filter object (e.g. `{ status: "active" }`) and an `order_by` field name, enabling server-side filtering and sorting of collection data.

### Fixed
- `query_collection_records` previously returned 401 on every call because the collection records endpoint requires an `x-cms-api-key` header in addition to the standard dashboard JWT; the API client now fetches and caches that key automatically and sends it with all collection-data requests.

## [1.30.0] - 2026-06-26

### Added
- New `list_customers` tool browses or searches the site's customer list; accepts `page`, `limit`, and `term` (name/phone/email keyword) and returns a compact projection of `name`, `phone_number`, `email`, `order_count`, `succeed_order_count`, `purchased_amount`, `reward_point`, `tags`, and `last_order_at` alongside a `total` count; complements the exact-match `find_customer` tool.

## [1.29.0] - 2026-06-26

### Added
- `scaffold_global_sections` now accepts a `logo` parameter (hosted image URL) that renders an `image` element in the header instead of the brand-name text node.
- `scaffold_global_sections` now accepts an `account` parameter (default `false`) that adds a `member-bar` (login/signup links) to the header right-hand action bar, for member-gated sites.
- `scaffold_global_sections` now accepts a `language` parameter (default `false`) that adds a `language-menu` switcher to the header right-hand action bar, for multilingual sites.

### Changed
- The header generated by `scaffold_global_sections` now includes a storefront `input-search` box by default (controlled by the new `search` parameter, which defaults to `true`), matching the layout found in real production templates; the right-hand action area is built dynamically so grid column widths adjust to whichever combination of search, account, language, cart, and CTA elements is enabled.

## [1.28.0] - 2026-06-26

### Added
- New `scaffold_popup` tool builds and saves a designed newsletter/promo popup (heading + subtext + email subscribe form + close button, centred modal) as a `popup` global source in one call; accepts `headline`, `subtext`, `cta_label`, `delay_seconds`, and `palette` overrides, auto-derives the accent colour from the active site theme, and supports `dry_run=true` (default) to preview the node before saving.

### Changed
- `get_build_guide` popup workflow section is rewritten to document the correct model: popup size and position live in `runtime.style` and `runtime.config` (`popupHorizontalPosition`, `popupVerticalPosition`), not in `specials`; the auto-open trigger (`openPopupAction`, `timeOpenPopup`, `page_ids`, `effect`, `timeAnim`) lives in `specials`; and the overlay flag (`popup_overlay:true`) belongs on the `open_popup` event, not on the popup node itself; the section now promotes `scaffold_popup` as the recommended fast path.

## [1.27.0] - 2026-06-26

### Added
- `build_page` now accepts an `seo` object (`title`, `description`, `keyword`, `favicon`, `thumbnail`) that is written to `page.settings.seo` with Open Graph mirroring; tokens such as `{{name_product}} | {{name_site}}` are supported so pages no longer publish with an empty title and description.
- `create_page` now accepts the same `seo` object and writes it to `page.settings.seo` via a follow-up `update_page` call.

### Changed
- `scaffold_store_pages` now reads the active site theme's colour matrix and, for light brand seeds (e.g. beige stores), automatically switches the generated page accent from `var(--color_20)` to `var(--color_24)` so white button labels stay readable; explicit `palette` overrides still take precedence.

### Fixed
- `create_page` now maps its `type` parameter to the correct numeric backend value (`main`→1, `store`→2, `member`→3, `blog`→4, `custom`→5, `error`→6, `maintain`→7); previously the raw string was forwarded to the backend and silently ignored.
- `create_page` now applies `slug` and `is_homepage` via a follow-up `update_page` call, matching the pattern used by `build_page`; previously these fields were passed in the create body and silently ignored by the backend.

## [1.26.1] - 2026-06-26

### Fixed
- `list_products` now correctly unwraps the `{ products, total_product }` API response shape, returning a product array and accurate total instead of silently passing through the raw response object.
- `list_orders` now correctly unwraps the `{ orders: { data, total_entries, count_status } }` response shape and exposes `count_status` in the result.
- `list_collections` now correctly unwraps the `{ data: { data, total_entries } }` response shape and reports `total_entries` as the collection total.
- `get_active_promotions` now reads the `promotions` array from the top level of the response instead of the nested `res.data.promotions` path, fixing an issue where it always returned an empty list.
- `search_promotions` now routes to a working endpoint (`/promotion_advance/all`) with client-side filtering for `type`, `status`, `keyword`, and `is_activated`, replacing an endpoint that returned 404 on production.
- The default page colour palette no longer uses `var(--color_00)` (white) for text; it now maps to the site theme matrix with `var(--color_04)` (black) for text and `var(--color_20)` (brand primary) for accent, so headings generated by `build_page` and `scaffold_store_pages` are visible on white backgrounds.
- `createPopup` now seeds `runtime.config` (centred horizontal and vertical position) and `runtime.style` (480 px width, white background, 12 px border-radius) by default, so popup elements created via `new_section` or `build_page` render with correct geometry instead of collapsing to zero size.

### Changed
- `get_build_guide` colour advice now documents the 5×5 theme variable matrix (`var(--color_RC)`), explicitly identifies `var(--color_00)` as white (for backgrounds and labels on accent only, never for body text), and recommends `var(--color_04)` for text and `var(--color_20)` for brand-accent buttons, prices, and highlights.

## [1.26.0] - 2026-06-26

### Fixed
- `create_product` now accepts a `short_description` parameter and sends it to the backend as `[{description}]` — the array shape the real product schema requires — so product cards and detail pages bound to `product::short_description` are no longer blank.
- The `description` parameter of `create_product` now documents that it binds to `product::description` on the detail page, distinguishing it from the new `short_description` card-binding field.

## [1.25.0] - 2026-06-26

### Changed
- `list_elements` now documents 16 previously-uncovered element types, completing curated attribute coverage across all 132 factory types: `popup` (modal/overlay with `trigger`, `effect`, `overlay`, and position config; built as a `global_source` and opened via `open_popup`/`close_popup`), `notify` (toast banner, often wired to `add_to_cart`'s `activeNotify`), `random-number` (fake-stock urgency widget), `table` (datagrid-bound data table with row-colour config), `rectangle-dataset` (dataset-bound styled box), `reward-point`, `referral-code`, and `input-product-note` (checkout/cart form fields), `lucky-wheel` (spin-to-win marketing minigame), `tee-form` (product-design/print-on-demand form), `warehouse` and `warehouse-dataset` (pickup-branch selector and its dataset bindings), `calendar` and `calendar-content` (appointment-booking calendar), `collapse-content` (accordion body panel), and `question-container` (quiz/survey question wrapper).
- `list_elements` now documents `favorite-icon` with `config.mask` and `config.colorActive` keys, event names `add_wishlist_product` / `wishlist_remove_item`, and a note that it pairs with the `wishlist` header element.

## [1.24.0] - 2026-06-26

### Changed
- `list_elements` now documents `tabIndex` and `text_animation_type` as shared `specials` present on every element, covering tab-panel visibility binding and text entrance animation.
- `list_elements` now documents richer `specials` and `config` for layout elements: `section` gains sticky config (`stickyPosition`, `stickyTop`, `showShadowWhenSticky`) and video/pattern background keys; `container` gains full floating/pinned config (`fixedPosition`, `fixedRight`, `fixedBottom`, `fixedLeft`, `pinnedPoint`, `unpinnedPoint`) and collapsible-height config (`initMaxHeight`, `isUseInitMaxHeight`); `line` gains a `type` special (`horizontal|vertical`); `rectangle` gains `fixedPosition` and `animation` config keys.
- `list_elements` now documents richer `specials` and `config` for media and content elements: `video` gains `autoplay`, `loop`, `showControl`, and `id` specials plus `config.ratio`; `video-dataset` gains course-specific specials (`autoRotateInMobile`, `show_list_video_lesson`, `show_next_video_lesson`); `gallery` gains `showNavigation`, `arrowColor`, and `autoplay_time` specials plus `image_ratio` and `showPaginate` config; `carousel` gains full autoplay, slide-list, and pagination specials and config; `swiper` gains comprehensive autoplay, pagination, and transition specials plus nav config, with notes now identifying it as the primary hero/banner slider; `embed` gains `htmlCode` and `type` (`code|iframe`) specials; `googlemap` gains a `type` special and `config.maxHeight`; `countdown` gains the full set of duration, daily-reset, promotion, and display-control specials plus digit-background config; `breadcrumb` gains `config.hoverColor`; `text-dataset` gains a `tag` special and `config.hover_color`.
- `list_elements` now documents richer `specials` and `config` for commerce elements: `grid-product` gains card-control specials (`show_button`, `show_button_on_hover`, `textQuickBtn`, `action_add_to_cart`, `show_total_sold`, `show_wholesale_price`, `show_divider`, `barValue`, `saleInfoDisplayText`, `saleInfoSoldoutText`, `disable_filter`, `disable_search`, `promotion_id`, `action_product_card`) and card-style config (`image_border_radius`, `cardBackground`, ribbon styling keys, `paginationColor`); `slider-product` gains a full specials set matching `grid-product`'s card controls plus slider keys (`autoplay`, `autoplay_time`, `autoplay_step`, `show_navigation`, `arrow_icon`); `product-gallery` gains `show_ribbon`, `zoom_type`, `autoplay_video`, and `infinity` specials and full thumbnail config (`thumbnailPosition`, `thumbnailWidth`, `thumbnailHeight`, `scrollDirection`); `cart-icon` and `wishlist` gain badge font-weight and background config; `quantity-input` gains `showLeftBtn`, `min`, and `max` specials and per-button style config; `attr` gains a `tooltip` special and swatch-style config; `payment` gains specials for method list (`options`), `icon_color`, `runNow`, and `config.activeColor`; `order-history` gains full pagination, label, filter-preset, and auto-cancel countdown specials plus display config; `coupon` gains form-field specials (`label`, `placeholder`, `required`, `auto_fill_coupon`) and field config; `promotions` and `promotions-short` gain `displayPromotions` and layout config; `grid-category` and `slider-category` gain `showCategories` specials and image/card styling config; `post-list` and `slider-post` gain pagination, source-mode, layout, and semantic-tag specials; `tags` gains `auto_category_type`, `auto_option`, `use_filter_or`, and `keyword_suggestions` specials.

## [1.23.0] - 2026-06-25

### Added
- `get_build_guide` now includes a category-page filter recipe explaining how sidebar filter widgets (`checkbox-group`, `color-group`, `tags`, `two-point-range`, `radio-group`, sort `dropdown`) connect to a `grid-product` via `specials.filter_elements` and `specials.sync_tab` to re-query the product grid when an option is selected.

### Changed
- `list_elements` now documents a shared input-styling config set (`backgroundInput`, `placeholderColor`, `labelColor`, `textPadding`, `optionBorderColor`, `optionBorderWidth`, `optionBorderStyle`, `optionBorderRadius`) across all input-like field types (`input`, `email`, `phone-number`, `text-area`, `password`, `select`, `checkbox`, `radio`, `address`, `otp-input`, `identity`, and others), replacing the previous partial per-element coverage.
- `list_elements` now documents richer `specials` for form input fields: `password`/`retype-password`/`current-password` gain `showHidePassword`; `select` gains `isRetrieve`; `checkbox` and `radio` gain `options`, `defaultValue`, and `icon_color`; `address` gains `useNewAddress`, `isColumn`, and province/district/commune placeholder keys; `postal-code` gains regex and character-count keys; `country` gains `countries[]` and `defaultValue`; `input-date` gains `field_connect_pos`; `otp-input` gains `time_otp`; `rating-input` gains star icon SVG and colour specials; `input-search` gains search-modal, scope, and full icon config.
- `list_elements` now documents the category-page filter specials (`filter_elements`, `sync_tab`, `count`, `use_button_filter`) on `checkbox-group`, `radio-group`, `dropdown`, `color-group`, `two-point-range`, and `tags`, annotating each widget's role in driving a `grid-product`.
- `list_elements` now documents 15 previously-undocumented element types: `search-form`, `search-droppable`, `two-point-range` (price-range slider filter), `color-group` (colour-swatch filter), `tags` (chip filter), `auto-number` (count-up animation), `agency` (store-locator list), `user-point-log` (loyalty reward-point history), `empty-product-layout`, `cart-items-empty`, `cart-droppable` (mini-cart drawer), `lesson-sidebar`, `lesson-items`, `next-lesson-droppable`, and `list-lesson-droppable` (course app).
- `list_elements` now documents `form` with three additional `specials.type` values (`customer_data`, `reset_password`, `forgot_password`), `multiForms`/`formParent` for split order forms, `tabIndex` for account-panel binding, and `autoGetInfoCustomer`.
- `list_elements` now documents navigation elements more completely: `menu` gains icon-mode config (`shapeType`, `url`, `mask`), `isPostList`, and hover/active style keys; `menu-item` gains `linkBlogCategory`, `linkCategoryTarget`, custom `link`, and `isSync`; `submenu` and `menu-droppable` gain animation config (`effect`, `timeAnim`); `member-bar` gains login/signup labels, popup ids (`login_popup`, `register_popup`), and avatar layout config; `member-dropdown` gains `dropdown_position`; `language-menu` gains `show_flag`, display `type`, and full colour config.
- `list_elements` now documents `tabs` with its `tabs[]` definition array, `navMode`, `showNav`, `showBullet`, `showDivider` specials, and `navPosition`/`alignNav`/`nav_display_style` config; `switch` gains `defaultValue`, `backgroundSlider`, `colorRound`, and `colorSlider`.

## [1.22.0] - 2026-06-25

### Added
- `list_bindings` now returns a `meta_keys` map documenting binding combine-keys mined from 34 production templates — `name_style`, `attr_id`, `prefix_content`, `separator`, `value` (dual-source computed display), `number_of_line_title`, and others — that control how a bound field renders or combines inside an element.
- Three new binding datasets are available: `agency` (store-locator branch fields: `name`, `phone_number`, `address`, `time`), `blog` (blog category heading on list pages), and `search_result` (search query and matched products on a search page).
- The `product` binding dataset now includes `discount_price_to_original_price` and eight course/LMS fields: `total_course`, `total_course_learning`, `course_member_quantity`, `course_total_time`, `course_video_quantity`, `lesson_name`, `lesson_description`, and `video_lesson`.
- The `cart_item` binding dataset now includes `cart_surcharge_fee`, `discount_percent`, `discount_reward_point`, and `total_price_all_promotions`.
- The `order` binding dataset now includes `order_promotion_coupon`; the `customer` dataset now includes `succeed_order_count`.
- 21 event actions previously flagged as unknown by `validate_page` are now recognized: `search`, `open_quick_view`, `back_to_menu_parent`, `toggle_group`, `add_wishlist_product`, `wishlist_remove_item`, `close_search`, `close_cart_item`, `edit_cart_item`, `change_column_grid_prd`, `open_product_page`, `set_address_default`, `copy_promotion`, `use_reward_point`, `transform_x`, `transform_y`, `cursor`, `lightbox`, `change_avatar`, and `open_preview_product_gallery`; the recognized event action count grows from 37 to 58.
- `get_build_guide` now includes a "Composition recipes" section describing self-rendering repeaters (`grid-product`, `slider-product`, `post-list`) versus hand-composed dataset-cell rows (`cart-items`, `order-items`, `layout-dataset`, `promotions`), and the canonical dual-menu header pattern (horizontal desktop `menu` + hamburger/collapse mobile `menu` with `cart-icon`, `input-search`, `member-bar`, and `language-menu`).

### Changed
- `list_elements` now documents two additional `menu` `type` values — `collapse` and `grid` — and its notes now describe the dual-menu header pattern (separate desktop and mobile `menu` elements) found in real production templates.
- `open_popup`, `open_page`, `add_to_cart`, and hover actions (`change_background`, `change_text_color`, `change_border_color`, `scale`) now expose additional optional fields (`apply_element`, `cursor`, `el_target_id`, `open_page_id`, `open_popup_id`, etc.) drawn from real template usage.
- `get_build_guide` binding documentation now covers the combine-keys (`name_style`, `prefix_content`, `value` for dual-source computed nodes, `number_of_line_title`, `attr_id`) and points callers to `list_bindings → meta_keys` for the complete reference.

## [1.21.0] - 2026-06-25

### Changed
- The `grid-product` factory now ships cross-industry neutral defaults (`image_ratio:"1/1"`, `gap_column`/`gap_row` 24, `products_per_load` 12) instead of the previous fashion-specific values (`image_ratio:"4/5"`, gaps 30/15, `products_per_load` 36, hard-coded 18 px font sizes); callers of `build_page` and `new_section` should now explicitly set `image_ratio`, column count, and font sizes to match the target brand.
- The `quantity-input` factory now defaults to `specials.spinner:"hide-spin"`, matching the universal pattern found across all five surveyed production templates; callers can override via `opts.specials`.
- `list_elements` now returns richer documentation for `grid-product`, covering the full `specials` surface (`category_id`, `show_rating`, `load_rating`, `show_ribbon`, `load_brand`, `load_category`, `on_hover`, `randomDisplay`, `typeLinkCategory`, `plugins`) and additional `config` colour keys (`productNameColor`, `productNameHover`, `productPriceColor`, `productOriginalPriceColor`), with a note that `image_ratio`, column count, and gaps are industry-dependent.
- `list_elements` now returns full documentation for `product-gallery` (`specials.showNavigation`, `specials.on_hover`, `config.sizeThumbnail`, `config.image_ratio`), `quantity-input` (`specials.spinner`, `specials.showRightBtn`, `config.textColor`), and `attr` (variation selector — `specials.attrName`, `specials.autoAttrName`, `specials.attrPrimary`, `specials.layout`, `specials.defaultSelected`, `config.borderColorHover`).
- `get_build_guide` PRODUCT GRID note now states that `grid-product` config is industry-dependent (surveyed fashion/kids/cosmetics/food/electronics), documents configurable ranges for `image_ratio` (4/5 fashion, 2/3 kids, 3/4 food, 1/1 square), `columns` (1–6), and `gap` (8–40), and adds guidance on using `attr (attrName:"auto")` for variation selectors and `quantity-input` defaulting to `spinner:"hide-spin"`.

## [1.20.0] - 2026-06-25

### Changed
- The header generated by `scaffold_global_sections` now uses a `menu` element with `menu-item` children for navigation links, matching real production template structure; each item's navigation is wired through `specials` (`linkType`, `linkPage`, `pageId` for pages; `linkType:"custom"` + `link` for URLs) instead of `events`, so nav links render and navigate correctly on the live storefront.

## [1.19.1] - 2026-06-25

### Fixed
- `create_site_from_template` now auto-generates a URL-safe slug from the site name when none is supplied, fixing the 400 error returned by the backend when `slug` is absent.
- The `grid-product` factory now merges caller-supplied `opts.config` and `opts.specials` over the defaults instead of silently discarding them, so `build_page` and `new_section` callers can override any card field.

### Changed
- Builder element factories for `grid-product`, `cart-icon`, and `product-gallery` now ship real designer-template defaults derived from production themes (`image_ratio` `4/5`, `products_per_load` 36, `gap_column` 30 / `gap_row` 15, bold price, `show_original_price` / `show_discount_on_price` enabled, a default bag SVG for `cart-icon`, thumbnail sizing for `product-gallery`), so pages generated by `build_page` and `new_section` match production template quality without additional config.
- Checkout page template generated by `scaffold_store_pages` now uses real `form_order` config keys (`backgroundInput`, `placeholderColor`, `labelColor`, `borderColor`, `borderRadius`), includes an email field, and adds a success event that redirects to the Thank-you page.
- `get_build_guide` now documents correct `grid-product` config keys (replacing the fictional `cardBorderRadius` / `cardBoxShadow`), the `menu-item` SPECIALS navigation pattern (vs. `events` on generic elements), and a form success-redirect recipe.
- `list_elements` now returns richer documentation for `grid-product`, `cart-icon`, `menu`, `menu-item`, `form`, `cart-items`, and `order-items`, with real config keys and behavioral notes mined from production templates.

## [1.19.0] - 2026-06-25

### Added
- New `scaffold_global_sections` tool generates a fully-designed global Header and Footer in one call — logo, nav links, cart icon, CTA button, and a branded footer with contact info and link columns — then embeds both on every page of the site; it skips a slot that already has a global section (pass `force=true` to override), and supports `dry_run=true` (default) to preview affected pages before committing.
- `scaffold_store_pages` now accepts a `style` parameter (`"rich"` default or `"minimal"`) and an optional `palette` override; `style:"rich"` generates fully-designed, palette-aware pages for every store page type — banner + breadcrumb + styled product grid (Category), two-column gallery/info layout with price, quantity, add-to-cart, trust badges, and related products (Product Detail), two-column cart and checkout layouts (Cart/Checkout), and a centred confirmation page (Thank-you) — with navigation automatically wired between them (add-to-cart→cart, cart→checkout, thank-you→home).

### Changed
- `get_build_guide` now describes the updated smart build flow: `scaffold_store_pages` produces fully-designed pages by default and `scaffold_global_sections` adds designed Header/Footer chrome in one call; `style:"minimal"` is documented as the opt-out for hand-built stubs.
- `get_intake_guide` `recommended_flow` now references `scaffold_store_pages (style:"rich")` and `scaffold_global_sections` in the recommended site-build sequence.

### Fixed
- `list_products` no longer returns a 400 error when called without explicit `page` or `limit` arguments; the tool now defaults `page` to 1 and `limit` to 50, and drops undefined or blank query keys before sending the request.

## [1.18.1] - 2026-06-25

### Changed
- `get_build_guide` now includes three new sections: "Build the WHOLE storefront" with per-page recipes for enriching category, product detail, cart, checkout, and thank-you pages to the same visual standard as the home page; "Global Header & Footer" documenting the `create_global_section` workflow (type `"header"`/`"footer"`, build-order rule — create page content first, then globals — and re-embed-after-overwrite pattern for `update_page_source`/`build_page`); and "Popups" covering the end-to-end workflow from building with `new_element("popup")` and `specials`, saving via `create_global_source` with `component:"popup"`, to triggering with `open_popup`/`close_popup` events.
- The server instructions now direct the agent to build the whole site (not just the home page), use `create_global_section` for a consistent header and footer on every page, and build newsletter or promo offers as popup global sources rather than inline sections — pointing to `get_build_guide` for per-page recipes and workflow details; `scaffold_store_pages` also now carries a notice in its description that the pages it creates are minimal starters (heading + binding element only) requiring enrichment and a global header/footer before the site is considered complete.

## [1.18.0] - 2026-06-25

### Added
- New `get_intake_guide` tool returns a step-by-step questionnaire and recommended build flow (create_site → products → build_page → global sections → publish_site) for use before starting a fresh site or page build; the server instructions now direct the agent to call it, gather the brief, restate the plan, and get confirmation before building.

### Fixed
- `publish_site` now automatically calls a new `rebuildSiteCss` routine before publishing, replaying the builder's `/save` pipeline to regenerate every page's compiled CSS; previously, sites edited only through the MCP shipped with stale or empty CSS and rendered unstyled on the live storefront.
- `stackChildren` and `rowChildren` now assign `constraintX: ["left","right"]` (stretch) to fill-width component types (`grid-product`, `slider-product`, `cart-items`, `order-items`, `post-list`, `grid-category`, `grid-blog`, `form`, and related repeaters) instead of the default `["centerLeft"]` (center), so product grids and other repeater layouts no longer collapse to a single column on the storefront.
- `create_product` now always includes `product_attributes: []` in the request body even for products with no attributes, preventing a 500 error on the storefront's product-attributes endpoint for attribute-less products.

## [1.17.1] - 2026-06-25

### Changed
- `get_http_function` and `get_site_custom_code` now include a "File / media uploads" section in the embedded HTTP function guide, documenting three ways to upload files from inside a function and receive a permanent CDN URL: automatic URL injection for multipart form-data file POSTs, `@webcake/media` `upload()` for re-hosting a remote URL or uploading base64 bytes, and a direct admin API call.

## [1.17.0] - 2026-06-24

### Added
- New `new_row` tool builds a multi-column responsive row container where child elements are placed side by side (left to right); the row auto-collapses to two columns on tablet and one column on mobile, with `column_gap`, `row_gap`, `col_widths`, and `collapse` parameters available for tuning.
- Container child specs passed to `new_section` and `build_page` now accept a `layout` field; set `layout:"row"` to place that container's children side by side instead of stacked, with optional `columnGap`, `rowGap`, `colWidths`, and `collapse` fields for fine-grained responsive control.

### Changed
- `get_build_guide` now includes a "Multi-column rows" section documenting the `new_row` tool and the `layout:"row"` container spec pattern, with examples for feature cards, category tiles, footer columns, and two-column hero layouts.

## [1.16.0] - 2026-06-24

### Added
- New `uninstall_app`, `update_app`, and `update_app_review` tools complete the app lifecycle: uninstall an installed app by subscription id, patch an app's config/status, and update the product-review app's `shop_info` and auto-approve settings specifically.
- New product-review tools: `list_reviews`, `get_review`, `get_review_products`, `create_or_update_review` (create a new review, edit an existing one, or post a shop reply via `is_shop: true`), `moderate_reviews` (bulk approve or hide by `permission`), and `remove_reviews`.
- New appointment-booking tools covering calendars (`list_appointment_calendars`, `create_appointment_calendar`, `update_appointment_calendar`, `delete_appointment_calendars`, `duplicate_appointment_calendars`), booked appointments (`list_appointments`), locations (`list_appointment_addresses`, `create_appointment_address`, `update_appointment_address`, `delete_appointment_addresses`), service types (`list_appointment_classifies`, `create_appointment_classify`, `update_appointment_classify`, `delete_appointment_classifies`), and assignees (`list_appointment_employees`, `create_appointment_employee`, `update_appointment_employee`, `delete_appointment_employees`).
- New affiliate tools: `get_affiliate_programs`, `get_affiliate_statistic`, `list_affiliate_products`, `list_affiliate_orders`, `list_affiliate_accounts`, `list_affiliate_payouts`, `update_affiliate_order_program`, `update_affiliate_product_program`, `upsert_affiliate_product`, `delete_affiliate_products`, `update_affiliate_payout_status`, `delete_affiliate_accounts`, and `update_affiliate_account`.
- New catalog-extras tools: brands (`list_product_brands`, `upsert_product_brand`), suppliers (`list_product_suppliers`, `upsert_product_supplier`), product tags (`list_product_tags`, `upsert_product_tag`), ribbons/sale-badges (`list_ribbons`, `upsert_ribbon`), materials (`list_materials`, `upsert_material`), variation detail (`get_variation`), measurement units (`get_product_measurement`, `update_product_measurement`), phone blocking (`list_blocked_phones`, `block_phone_customers`, `unblock_all_phone_customers`), contact-for-price config (`get_price_contact`, `update_price_contact`), and single-category fetch (`get_category`).
- New site-configuration tools: custom domains (`list_domains`, `add_domain`, `update_domain`, `verify_domain`, `delete_domain`, `check_domain`), SEO 301 redirects (`list_redirect_urls`, `create_redirect_url`, `update_redirect_url`, `delete_redirect_urls`), shipping rules (`get_shipping`, `update_shipping`), UTM links (`list_site_utms`, `create_site_utm`, `update_site_utm`, `delete_site_utms`), activity logs (`list_entity_logs`), saved table filters (`list_saved_filters`, `create_saved_filter`, `update_saved_filter`, `delete_saved_filter`), general settings and identity (`update_site_settings`, `rename_site`, `update_site_slug`), fonts (`list_fonts`, `remove_font`, `list_font_groups`, `create_font_group`, `remove_font_group`), and API keys / publish history (`list_api_keys`, `list_publish_histories`).
- New marketing and CRM tools: transactional email templates (`get_email_templates`, `save_email_templates`), contact-form submissions (`list_contacts`, `create_contact`, `delete_contacts`), newsletter subscribers (`list_subscribers`, `create_subscriber`, `delete_subscribers`), customer tags (`list_customer_tags`, `upsert_customer_tag`, `assign_customer_tags`), team members (`list_employees`, `invite_employee`, `update_employee_permissions`, `delete_employees`), site invitations (`list_invitations`, `accept_invitation`, `refuse_invitation`), analytics snapshots (`get_insight_today`, `get_insight`), and account notifications (`list_notifications`, `mark_notification_read`).
- New multilingual tools: `add_site_languages` (set the complete list of enabled languages), `set_default_language`, `list_translations` and `save_translations` (covering all translatable resource types: product, combo_product, product_attribute, category, ribbon, article, article_category, promotion, page_name, site, notification), and `auto_translate` (machine-translate a JSON key→value blob between two language codes).
- New media-library and PWA tools: `list_media_folders`, `list_media_content`, `list_media_all`, `get_media_capacity`, `upload_media_base64` (upload an image from a base64 data URI and receive a CDN URL), `update_media_folder`, `update_media_content`, `empty_media_trash`, `get_pwa`, and `update_pwa`.
- New advanced-app tools: Product Design (`get_device_templates`, `create_products_from_device_templates`), Personal Product Design/PPD (`list_ppd`, `upsert_ppd`, `remove_ppd`, `get_ppd_variation_template`), and Course app (`list_courses`, `get_course`, `create_course`, `update_course`, `delete_course`, `delete_courses`, `get_course_members`).
- New sale-channel tools: sitemap (`sync_sitemap`, `rebuild_sitemap`), partner product feeds for Google Shopping, Facebook, and other channels (`list_partner_feeds`, `create_partner_feed`, `update_partner_feed`, `delete_partner_feeds`, `list_partner_feed_products`, `sync_partner_feed`), and read-only Google Merchant records (`list_google_merchants`).
- New `list_tool_groups` tool lists all 15 tool groups with per-group tool counts and whether each group is loaded natively or available on-demand.
- New `search_tools` tool finds tools across the full 271-tool catalog by English keyword, returning name, group, description, and JSON input schema; covers all groups including those not natively loaded.
- New `invoke_tool` tool runs any WebCake tool by its exact name with zod-validated arguments, enabling callers to use on-demand groups without loading the full catalog into context.

### Changed
- Tools now load under a progressive-disclosure model: the four core groups (session, page building, store, content, ~123 tools) register natively on startup; the remaining 11 groups (marketing, i18n, media, appointment, affiliate, reviews, site_config, catalog, apps_advanced, channels, automation) are on-demand and reached via `search_tools` + `invoke_tool`, preventing all 271 tool schemas from consuming context budget at once.
- A capability-map index listing every tool group and its load status ([loaded] vs. [on-demand]) is injected into the system prompt so the model always knows which domains exist and when to call `search_tools`.
- The `WEBCAKE_TOOLS` environment variable (and `ServerOptions.tools`, per-request `x-webcake-tools` header, or `?tools=` query parameter) controls which groups load natively; accepted forms: `all`, a comma-separated group list such as `core,marketing`, or a delta form such as `+i18n,-store`.

## [1.15.1] - 2026-06-24

### Fixed
- `update_page_element`, `update_page_elements`, `update_global_source_element`, and `update_global_source_elements` now normalize `events` and `bindings` arrays on update, ensuring every entry has a valid `id` and `eventName`; previously events were stored without `eventName` and the storefront renderer never dispatched them.
- Event normalization now applies the correct element-type-aware default `eventName` on both creation and update paths, mirroring the builder editor: `form→success`, `swiper→tab`, `popup→hide`, `input-search→onenter`, `submit-button→hover`; all other element types default to the action's own trigger or `click`.
- `normalizeBindings` now accepts a bare `"name::field"` string entry and converts it to a well-formed binding object, preventing a dropped binding when callers pass the shorthand target notation.

## [1.15.0] - 2026-06-24

### Added
- New `get_global_section` tool returns a compact tree representation of a single global section (Header/Footer/block), listing each element's id, type, text, class, bindings, and events in 3–5x fewer tokens than raw JSON; pass `raw=true` to retrieve the full tree via the large-result cache instead.
- New `search_global_section_elements` tool searches and filters elements within a global section by type, id substring, custom class, text content, or presence of bindings/events, without loading the full element tree.
- New `get_global_section_element` tool returns full detail (style, config, specials, events, bindings, responsive bp1..bp4, children ids) for a single element inside a global section.
- New `create_global_section` tool creates a reusable global section (Header, Footer, or shared block) via the builder's `/save` pipeline and atomically embeds the same section node into page sources so it renders across the site; supports `dry_run=true` (default) to preview which pages would change before committing.
- New `delete_global_section` tool deletes a global section record and removes its node from every page source in a single atomic save; supports `dry_run=true` (default) to preview affected pages.
- New `read_cached_result` tool reads a paginated slice of a large result stored in the session cache by another tool, enabling chunk-by-chunk access to payloads that are too large to fit in a single tool result.
- New `list_cached_results` tool lists all large results currently held in the session cache, showing cache_id, label, size in characters, and age.

### Changed
- `list_global_sections` now returns a slim summary (id, slot, element count, type histogram, custom classes, ~1 KB) instead of the raw multi-megabyte tree, preventing token overflow on real sites; use `get_global_section` to drill into a specific section's element tree.

## [1.14.0] - 2026-06-24

### Added
- New `list_events` tool returns the authoritative interaction-events catalog: 9 triggers (click, hover, submit, success, ...) and 38 actions (open_page, scroll_to, toggle, open_popup, add_to_cart, buy_now, phone_call, open_link, ...) with the exact extra fields each action requires; pass events to `new_element` or `new_section` via `opts.events`.
- New `list_bindings` tool returns the authoritative data-binding catalog: 14 datasets (product, cart_item, order, order_item, post, category, customer, customer_address, ...) with their exact `target` field names, the page `type` each dataset requires, and how repeater children (grid-product, cart-items, post-list, ...) resolve per-item bindings automatically; pass bindings to `new_element` via `opts.bindings`.

### Changed
- `new_element` and `new_section` now automatically attach and normalize `opts.bindings` and `opts.events` on the returned node, auto-minting valid `id` values and inferring `name`/`eventName` — callers no longer need to set ids by hand.
- `validate_page` now validates every node's `events` and `bindings` arrays against the authoritative catalogs, reporting warnings for unknown triggers, unknown actions, missing required action fields, dangling in-page event targets (`toggle_id`, `scroll_to_id`, `change_tab_id`, `target_id`), and unrecognized binding targets.
- `get_build_guide` now includes a full Events section documenting triggers, the most-used actions with their required fields, and a code example using `add_to_cart`; the bindings section is expanded with repeater-context rules (how `grid-product → product`, `cart-items → cart_item`, and `post-list → post` per-item resolution works).
- `get_element` now surfaces hints to call `list_events` and `list_bindings` alongside its existing layout hints.

## [1.13.0] - 2026-06-24

### Added
- New `restore_file_version` tool rolls a CMS file back to a saved version in one step: it reads the chosen version's content (via `get_file_versions`) and writes it back with `update_cms_file`; omit `version_id` to restore the most recent snapshot, completing the save/list/restore versioning loop.

### Changed
- `get_file_versions` description now references `restore_file_version` as a one-step alternative to manually passing saved content back to `update_cms_file` or `update_http_function`.

## [1.12.1] - 2026-06-24

### Fixed
- `save_file_version` and `get_file_versions` both sent the parameter as `cms_file_id`, but the backend reads `file_id`; versions were saved unlinked to any file and version history always returned empty.

### Changed
- `get_file_versions` description now states that each returned version includes its full saved content, and documents how to restore a prior version by passing that content to `update_http_function` (for HTTP-function files) or `update_cms_file`.

## [1.12.0] - 2026-06-24

### Added
- New `update_product` tool updates an existing product's `name`, `description`, `images`, `category_ids`, `is_published` flag, or `variations` (price/stock/SKU per variant); pass only the fields to change alongside `product_id`.
- New `set_product_published` tool publishes or unpublishes one or more products by `product_ids` in a single call, without requiring a full `update_product`.
- New `delete_product` tool deletes one or more products by `product_ids`.
- New `update_product_category` tool updates a product category's `name`, `image`, `description`, or visibility (`hidden` flag) by category `id`.
- New `delete_product_category` tool deletes one or more product categories by `ids`.

## [1.11.1] - 2026-06-24

### Fixed
- `create_site_from_template` now calls the dedicated `import_store_to_theme` API instead of the generic site-duplicate endpoint, correctly cloning the template's pages, global sections, cart, popups, styles, and fonts into the new site.

### Changed
- `create_site_from_template` now requires `theme_id` as the sole template identifier; the `template_site_id` parameter is removed — pass the `theme_id` returned by `semantic_search_themes` or `list_template_themes` directly.
- `semantic_search_themes` and `list_template_themes` results no longer include the `template_site_id` field, which was only needed to feed the now-removed parameter.

## [1.11.0] - 2026-06-24

### Added
- New `create_site_from_template` tool clones a marketplace template (all its pages, page-sources, and settings) into a new account-owned site, switches to it automatically, and returns a preview URL; accepts `theme_id` (from `semantic_search_themes` / `list_template_themes`) or `template_site_id` directly, with an optional `slug` and a `switch_to` flag (default `true`).
- `semantic_search_themes` and `list_template_themes` results now include a `template_site_id` field exposing the template's source site id, and the response now includes a top-level `hint` directing agents to call `create_site_from_template` after picking a theme.

## [1.10.0] - 2026-06-24

### Added
- New `scaffold_store_pages` tool creates the standard storefront pages (Category, Product, Cart, Checkout, Thank-you) so navigation links resolve instead of returning 404; optional `include_member` and `include_blog` flags add login/register/profile and blog/post pages; pages that already exist are skipped; `dry_run=true` (default) previews what would be created without making any changes.

### Changed
- Sections built by `new_section` now receive default vertical padding (56 px top and bottom) and stacked children get a 16 px `rowGap` so layouts breathe instead of cramming elements edge-to-edge.
- `get_build_guide` now includes a "Make it look DESIGNED" playbook covering section padding and background variety, spacing rhythm, typography hierarchy, required button colour styling (`background` and `color` must be set explicitly), hero-with-background-image layout, product-grid card config keys (`cardBorderRadius`, `cardBoxShadow`, `productNameColor`, `productPriceColor`), and brand accent colour usage via `var(--color_NN)` theme variables.

## [1.9.0] - 2026-06-24

### Added
- `search_images` now accepts an `upload` parameter (default `true`) that re-hosts each Pexels result on the WebCake CDN and adds a `cdn_url` field to every photo entry ready to use in `runtime.config.src` or product images; pass `upload:false` to browse raw Pexels URLs without re-hosting.
- Image CDN uploads are now cached per site so that uploading the same source URL or local file path a second time returns the cached CDN URL instantly; in `serve` mode the cache is stored in Redis (shared across instances, survives redeploys), with an automatic fallback to a local JSON file in stdio/npx mode.

### Changed
- `search_images` now re-hosts results to the WebCake CDN by default, because the storefront whitelists image domains and raw Pexels URLs will not render on a page; the response includes an `uploaded_to_cdn` flag and a `note` field indicating which URL to use.
- `get_build_guide` now documents that `runtime.config.src` for image elements must be a WebCake CDN URL, since external URLs from Pexels or other sources are not whitelisted and will not display on the storefront.

## [1.8.0] - 2026-06-23

### Added
- New `list_automations` tool returns each automation's `id`, `name`, `status`, and trigger info so agents can find the `automation_id` required by `send_mail` or by `sendMail` inside an HTTP function.
- New `create_automation` tool creates a site automation with a `name`, `status`, and `rule` (trigger + actions map), and automatically installs the Automation app on the site if it is not already present.
- New `update_automation` tool updates any combination of `name`, `description`, `status`, or `rule` on an existing automation by `id`.
- New `delete_automation` tool deletes one or more automations by their `id` values.
- New `install_app` tool registers a named application (e.g. `automation`, `send_email`, `cms`) on the current site and is idempotent — it returns immediately if the app is already installed.

### Changed
- `send_mail` now uses the correct `{ automation_id, data }` request contract; the former `to` / `subject` / `body` parameters are replaced by `automation_id` (a UUID from `list_automations`) and a `data` payload object passed to the email template.
- `list_apps` now returns a normalized `apps` list that includes a `type_name` string alongside the numeric `type` code, and appends an `app_types` reference map to the response.
- `get_app` now accepts the app type as either a numeric code or a human-readable name string (e.g. `"automation"`).
- The embedded HTTP function guide returned by `get_http_function` and `get_site_custom_code` is substantially expanded: the full `request` argument shape is documented, each `@webcake/*` module now shows its exact backend endpoint and accepted fields, sandbox globals and runtime limits are listed, and a complete end-to-end example function is included.

## [1.7.0] - 2026-06-23

### Changed
- The web guide landing page (served via the `serve` command) is reframed to lead on full-storefront creation: the hero, meta description, "What you build" gallery, example prompt, and product-tool group description now highlight creating products, categories, shop pages, and blog posts with images — replacing the previous single-page-build narrative.
- The web guide visual theme is retoned from purple/lavender to teal/neutral, the dark mode is deepened, the body now uses a subtle vertical gradient, a layered teal aurora mesh, a faint masked grid texture, and a third animated blob are added for visual depth.

## [1.6.0] - 2026-06-23

### Added
- `get_element` now returns an `attributes` field with a curated per-element reference covering the meaningful `specials`, `config`, `events`, and `bindings` keys — sourced from 329 real published pages, factory defaults, and builder panel traits — so agents know which keys to set before authoring or editing an element.

## [1.5.1] - 2026-06-23

### Fixed
- `build_page` now passes the finalized page `source` to `create_page` in the initial create call (required by the backend), then sets `slug` and `is_homepage` via a follow-up `update_page` call; the previously broken separate `updatePageSource` step is removed.
- `create_product` now always sends `categories` and `ribbons` as arrays, preventing a 500 error from the backend when either field is nil; the new product id is now correctly parsed from `res.product.id`.
- `publish_site` now fetches the current site settings before publishing and sends them as a JSON string, preventing a 422/500 error that previously nulled out settings (disabling `use_store`, `use_blog`, and similar flags) on each publish.

## [1.5.0] - 2026-06-23

### Added
- New `create_product` tool creates a storefront product (simple name + price, or advanced with named `attributes` and per-SKU `variations`); accepts hosted image URLs and `category_ids` so `grid-product` and `slider-product` bindings have real merchandise to display.
- New `create_product_category` tool creates a product category and returns the new `category_id` to pass to `create_product`.
- New `create_blog_category` tool creates a blog/article category and returns the new `category_id` to pass to `create_article`.

### Changed
- `create_article` is rewritten to use the dashboard command pipeline: `category_ids` (array) replaces `category_id`, the `slug` / `tags` / `is_hidden` parameters are removed, all fields except `name` are now optional, and the backend generates the article id and slug.
- Server instructions now document the recommended data-population flow for a fresh site: `create_site` → `create_product_category` / `create_blog_category` → `create_product` / `create_article` → `build_page` → `publish_site`.

## [1.4.0] - 2026-06-23

### Changed
- The `install` command's interactive wizard now presents numbered choices with ANSI colour output and a completion summary.
- The `install` command now supports 11 IDEs and agent hosts (up from 5), adding Codex (TOML format), Antigravity, Gemini CLI, Cline, Kiro, and OpenCode alongside the existing Claude Desktop, Claude Code, Cursor, Windsurf, and VS Code; Claude Code is configured via `claude mcp add` when the CLI is available; `uninstall` removes the server entry from all 11 configs.
- The browser-login success page shown after `login` completes is redesigned with a gradient card, animated checkmark, and dark-mode support; on macOS the CLI automatically re-focuses the originating terminal or IDE after the token is received.

### Fixed
- On Windows, the `login` command now opens the authorization URL via `cmd /c start` with verbatim argument passing so the `&state=` query parameter is no longer truncated by the shell command separator.
- The `login` callback server now ignores requests to paths other than `/callback` (such as favicon fetches) so stray browser requests no longer abort the login flow, and live keep-alive connections are dropped on shutdown so the CLI process exits promptly.

## [1.3.0] - 2026-06-23

### Added
- New `create_site` tool creates a brand-new storefront site for the current account (seeded with sample products, categories, and a blog), optionally switches to it immediately, and returns a preview URL; quota errors on free accounts (4-site limit) are surfaced with a clear message.

### Changed
- Sections built by `new_section` now use the builder's centred 3-column grid (flexible margin · up to 1300px content column · flexible margin), matching the builderx_spa layout model; children are placed in the centre column (`columnStart:2`, `columnEnd:3`) instead of the former single-column layout.
- `get_build_guide` now documents the correct breakpoint key names (`bp1`..`bp4`, replacing former aliases `tablet` and `laptop`), the centred 3-column section grid, concrete data-binding target names (`product::product_price`, `cart_item::cart_item_price`, `order_item::product_name`, etc.), theme colour variable syntax (`var(--color_NN)`), and the automatic `runtime`-to-breakpoint expansion that `build_page` and `add_section` perform on save.

### Fixed
- `build_page` and `add_section` now expand each node's `runtime.{style,config}` into the four per-breakpoint keys (`bp1`, `bp2`, `bp3`, `bp4`) the storefront renderer reads before saving the page; previously, nodes saved with only a `runtime` key appeared completely unstyled because the renderer does not fall back to `runtime`.

## [1.2.0] - 2026-06-23

### Added
- `upload_images` replaces `upload_image` with batch support (1–20 sources per call), parallel uploads, and a `dry_run` mode that previews what would be processed without uploading.
- `upload_images` accepts local file paths (absolute, `~/`, `file://`) in stdio mode so images on the user's machine can be uploaded directly to the site CDN.
- `build_page` now accepts a `type` enum (`main`, `store`, `member`, `blog`, `custom`, `error`, `maintain`) and automatically enables the matching site data-source flag (`use_store`, `use_member`, `use_blog`, `use_error`, `use_maintain`) before creating the page, so product, customer, and blog bindings resolve on first load.
- `get_build_guide` now includes a "Page types & data sources" section documenting the page kind enum, `PAGE_TYPE` numeric values, required data-source flags, and binding names for each special page type.

### Changed
- `build_page`'s `type` parameter is now a typed enum instead of a free string; the dry-run response includes new `page_type_num` and `will_enable_feature` fields, and the success response includes `page_type` and `data_source`.
- References to `upload_image` in `ingest_html` and `ingest_url` hints have been updated to `upload_images`.
- `set_image_alts` no longer auto-caches generated alt text between runs; the `cached_alt` field has been removed from `list_image_alts` output.

### Removed
- `upload_image` (singular) has been replaced by the new `upload_images` batch tool.
- `get_cached_image_alts`, `save_image_alts_cache`, `list_image_alts_cache`, `sync_image_alts_to_mongo`, and `sync_image_alts_from_mongo` tools have been removed along with the local image-alt cache and MongoDB sync layer.

## [1.1.4] - 2026-06-23

### Added
- The remote landing page served by the `serve` command now includes a "What's new" section that renders a version timeline loaded from a build-time `changelog.json` (generated from CHANGELOG.md and CHANGELOG.vi.md), with the current version shown as a pill badge in the hero bar and a nav link added to the page navigation.

## [1.1.3] - 2026-06-23

### Changed
- The `install` command's interactive wizard now runs a three-step flow: environment selection (`prod` / `staging` / `local`), authentication, then IDE configuration.
- During `install`, the authentication step now offers a recommended browser-login path (credentials saved to the local config file, not injected into IDE environment blocks) alongside the existing manual token + session ID paste option.
- The remote landing page's "Way ②" now directs users to `webcake.io/mcp-remote-store` to retrieve a personal pre-authenticated connector link instead of displaying a static MCP endpoint URL, and adds a security note that the personal link contains login credentials.

## [1.1.2] - 2026-06-23

### Fixed
- The server no longer crashes at startup in container environments built with `npm ci --ignore-scripts`; the `better-sqlite3` native SQLite module has been replaced with plain JSON file persistence (`config.json` and `image-alt-cache.json`) stored in `~/.webcake-storefront-mcp/`.

### Changed
- The landing page served by the `serve` command has been recolored from violet/indigo to teal-green (`#108B67`).
- The landing page no longer displays npm version, download, and license shields.io badges, and the footer no longer includes links to npm or the `/health` endpoint.
- The descriptions of `get_cached_image_alts`, `sync_image_alts_to_mongo`, and `sync_image_alts_from_mongo` now refer to the "local cache" instead of "local SQLite cache" to reflect the storage migration.

## [1.1.1] - 2026-06-23

### Added
- The `serve` command's OAuth token store now optionally uses Postgres (via `DATABASE_URL`) for durable persistence across restarts and shared state across multiple instances behind a load balancer, and Redis (via `REDIS_URL`) for caching access-token lookups; both are optional and the server falls back to in-memory when neither is configured.
- The landing page served at `/` by the `serve` command now supports bilingual content (Vietnamese and English) selectable via the `?lang=en` query parameter.

### Changed
- The landing page at `/` has been redesigned with simplified, non-technical copy and an updated violet/indigo color palette.

## [1.1.0] - 2026-06-23

### Added
- The `serve` (remote Streamable-HTTP) mode now embeds a full OAuth 2.1 Authorization Server at `/authorize`, `/token`, `/revoke`, `/register`, and `/.well-known/oauth-authorization-server`, allowing the claude.ai Connector Directory to authenticate via a browser-based PKCE consent flow without pre-sharing credentials.
- The `serve` command now serves a marketing landing page at `/` (HTML for browsers and known crawlers, JSON for programmatic clients) plus a favicon at `/favicon.svg` and `/favicon.ico`.
- Self-hosted Privacy Policy page at `/privacy` (also `/privacy-policy`) and Terms of Service page at `/terms` (also `/tos`), suitable for Claude Connectors Directory submissions.
- A `/health` endpoint is now served by `serve` mode (JSON response for uptime probes, landing HTML for browsers).

### Changed
- Unauthenticated requests to `/mcp` in `serve` mode now receive a `401 WWW-Authenticate` challenge by default, triggering the OAuth flow in supported clients such as claude.ai; set `WEBCAKE_OAUTH=0` to disable enforcement and retain the previous header/query-param-only auth behavior.
- OAuth redirect URIs are now constructed using `X-Forwarded-Proto` and `X-Forwarded-Host` headers when present, enabling correct operation behind a reverse proxy.

## [1.0.3] - 2026-06-23

### Added
- MIT license (Copyright vuluu2k) added to the package.

### Fixed
- The server no longer exits at startup when `WEBCAKE_API_URL` is not set; the API base URL defaults to the `prod` preset and can be overridden with `WEBCAKE_API_URL` or `WEBCAKE_ENV`.

## [1.0.2] - 2026-06-23

### Changed
- The `install` command no longer prompts for a Site ID; it now prompts for the Session ID (`WEBCAKE_SESSION_ID`) instead, since the active site is chosen at runtime via `list_my_sites` and `switch_site`.
- `WEBCAKE_SITE_ID` is no longer required at startup; on first interaction the server instructs the AI to call `list_my_sites` and `switch_site` if no site has been selected yet, and the choice is persisted across sessions.

## [1.0.1] - 2026-06-23

### Added
- Named environment presets (`local`, `staging`, `prod`) selectable via `--env` flag or `WEBCAKE_ENV` variable, defaulting to `prod` so `WEBCAKE_API_URL` no longer needs to be set manually.
- `staging` environment preset added with endpoints `api.staging.storecake.io` / `staging.webcake.io`.
- `publish_site` now returns a `preview_url` field: the site's custom domain if configured, otherwise a per-environment subdomain (prod) or path-based URL (local/staging).
- `login` now captures and persists the `wsid` session ID alongside the bearer token so `WEBCAKE_SESSION_ID` is populated automatically after connecting.

### Changed
- `login` command now opens the `/mcp-storefront` handoff page instead of `/mcp-connect`.
- Production API endpoint updated from `api.storecake.io` to `api.storefront.webcake.io`; app URL updated from `builder.webcake.io` to `webcake.io`.

### Removed
- Knowledge-management tools `sync_knowledge`, `list_knowledge`, `get_knowledge`, `create_knowledge`, `update_knowledge`, and `delete_knowledge` have been removed.
