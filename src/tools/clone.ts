// clone_page / get_clone_script: a rendered web page → native BuilderX sections (builder/clone.ts).
// The converted source is parked in the result cache and handed to build_page by reference
// (`source: "cache:clone-<id>"`), so every build_page guard (validation, slug, breakpoints) applies
// and a 300 KB source never has to travel through the agent's context.
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { WebcakeCmsApi } from "../api.js";
import type { Handle } from "../server.js";
import { CLONE_SCRIPT, PROBE_SCRIPT, PROBE_WIDTHS, capturePage, snapshotToSource, imageRefs, rewriteImages } from "../builder/clone.js";
import { validatePage, walk } from "../builder/page.js";
import { codeOf } from "../builder/element-schema.js";
import { REVIEW_SCRIPT, REVIEW_WIDTHS, reviewClone, auditPage } from "../builder/clone-review.js";
import { shotRegions, sectionShots, HOLD_EVENTS } from "../builder/section-shots.js";
import { cachePut } from "./result-cache.js";
import { cdnUpload } from "./builder-extras.js";
import { assertPublicUrl, ssrfGuardOn } from "../ssrf.js";

const RUN_HINT =
  "Open the page in your browser tool at ~1440px wide, let it load, run `script` there (chrome-devtools evaluate_script / claude-in-chrome javascript_tool / playwright evaluate — it is an async expression returning JSON), then call clone_page({ snapshot: <the result> }). For a faithful tablet/phone layout (what hides, mobile-only elements, real font sizes, rows that stay rows) also: for each [bp, width] of `probe_widths`, resize the viewport to that width, wait ~400 ms, evaluate `${probe_script}(${JSON.stringify(snapshot.probe)})` and set snapshot.probes[bp] to the result — before sending the snapshot. Without probes the clone still works, with guessed tablet/phone layout.";

/** Headless capture with a local Chrome via playwright-core (optional dependency). `run` measures the loaded page (default: the clone capture). */
async function captureWithChrome(url: string, width: number, run: (page: any) => Promise<any> = (page) => capturePage(page, width)): Promise<any> {
  const mod = "playwright-core";
  let chromium: any;
  try {
    ({ chromium } = await import(mod));
  } catch {
    throw new Error("NO_BROWSER: playwright-core is not installed here.");
  }
  let browser: any;
  // Hosted: WebRTC would open UDP to any address without touching page/context routing.
  const args = ssrfGuardOn() ? ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"] : [];
  // Playwright passes --no-sandbox unless chromiumSandbox is true, and the page loaded is
  // untrusted. CHROMIUM_NO_SANDBOX=1 is the opt-out for hosts where the sandbox can't start.
  const noSandbox = process.env.CHROMIUM_NO_SANDBOX === "1";
  if (noSandbox) console.error("[clone] CHROMIUM_NO_SANDBOX=1: Chrome runs WITHOUT its sandbox; a page exploit reaches this process.");
  const target = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
  try {
    browser = await chromium.launch({ ...target, headless: true, args, chromiumSandbox: !noSandbox });
  } catch (e: any) {
    throw new Error(`NO_BROWSER: no local Chrome (${String(e?.message || e).split("\n")[0]}). Set CHROME_PATH or use get_clone_script.`);
  }
  try {
    // Service workers fetch outside routing; a capture doesn't need them.
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    // Section pictures are shot past the viewport: the page's resize handlers are held then (section-shots.ts).
    await context.addInitScript(HOLD_EVENTS);
    // Hosted: Chrome would load internal addresses for the caller. context.route covers popups
    // too. Chrome follows a redirect without routing the next hop, so the chain is walked here
    // (every hop checked, at most 5) and the final answer is served under the first URL;
    // WebSockets are closed outright.
    // ponytail: a redirected document keeps its first URL as base (relative links resolve there).
    if (ssrfGuardOn()) {
      await context.routeWebSocket("**/*", (ws: any) => ws.close());
      await context.route("**/*", async (route: any) => {
        let u = route.request().url();
        if (/^(data|blob):/.test(u)) return route.continue();
        try {
          for (let hop = 0; ; hop++) {
            await assertPublicUrl(u);
            const res = await route.fetch({ url: u, maxRedirects: 0 });
            const loc = res.headers()["location"];
            if (res.status() < 300 || res.status() > 399 || !loc) return await route.fulfill({ response: res });
            if (hop >= 5) throw new Error("Too many redirects.");
            u = new URL(loc, u).toString();
          }
        } catch {
          await route.abort("blockedbyclient").catch(() => undefined);
        }
      });
    }
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => undefined);
    return await run(page);
  } finally {
    await browser.close();
  }
}

/** One line per section: what it holds, so the agent can judge the clone without the source. */
function outline(sections: any[], roles: string[]) {
  const label = (n: any, d: number): string => {
    const kids = n.children || [];
    const row = n.runtime?.config?.__row;
    const txt = n.specials?.text ? ` "${String(n.specials.text).replace(/<[^>]+>/g, "").slice(0, 28)}"` : "";
    const head = `${n.type}${txt}`;
    if (!kids.length || d > 2) return head;
    return `${head}${row ? " row" : ""}[${kids.slice(0, 6).map((k: any) => label(k, d + 1)).join(", ")}${kids.length > 6 ? `, …+${kids.length - 6}` : ""}]`;
  };
  return sections.map((s, i) => `#${i + 1} ${roles[i]}: ${(s.children || []).map((k: any) => label(k, 1)).join(" | ")}`.slice(0, 400));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Re-host every picture of a cloned source with `upload` (cdnUpload in the tool; a fake in tests).
 *  Each image: the url, then the same url without its query (an on-the-fly resize/format param the
 *  CDN may refuse), each tried `tries` times with backoff unless the answer is a hard 4xx. What still
 *  fails is taken out of the page (a picture the storefront can't show would only block the save
 *  with IMAGE_HOST) and listed with the elements that held it, so build_page takes the ref as is. */
export async function rehost(source: any, upload: (src: string) => Promise<string>, opts: { tries?: number; delayMs?: number; workers?: number } = {}) {
  const { tries = 3, delayMs = 500, workers = 4 } = opts;
  const map = new Map<string, string>();
  const errors = new Map<string, string>();
  const queue = imageRefs(source);
  const one = async (src: string) => {
    const bare = /^https?:/.test(src) && src.includes("?") ? src.slice(0, src.indexOf("?")) : "";
    let last = "";
    for (const cand of bare ? [src, bare] : [src])
      for (let i = 0; i < tries; i++) {
        if (i) await sleep(delayMs * 2 ** (i - 1));
        try {
          return map.set(src, await upload(cand));
        } catch (e: any) {
          last = String(e?.message || e).slice(0, 160);
          // 404/403/400…: this url won't change its answer (408/429 and 5xx/network are retried).
          if (/\((4\d\d)\)/.test(last) && !/\((408|429)\)/.test(last)) break;
        }
      }
    errors.set(src, last);
  };
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let src = queue.shift(); src; src = queue.shift()) await one(src);
  }));
  rewriteImages(source, map);
  const failed = errors.size ? dropImages(source, errors) : [];
  return { hosted: map.size, failed };
}

/** Take failed pictures out: an image element goes, a background keeps its colour/gradient. */
function dropImages(source: any, errors: Map<string, string>) {
  const where = new Map<string, Set<string>>();
  const hit = (src: string, n: any) => where.set(src, (where.get(src) || new Set()).add(n.id));
  walk(source, (n: any) => {
    if (!Array.isArray(n.children)) return n;
    n.children = n.children.filter((k: any) => {
      const src = k.runtime?.config?.src ?? k.specials?.src;
      return !(k.type === "image" && errors.has(src) && (hit(src, k), true));
    });
    return n;
  });
  rewriteImages(source, new Map([...errors.keys()].map((u) => [u, ""])), hit);
  return [...errors].map(([src, error]) => ({ src, error, elements: [...(where.get(src) || [])] }));
}

export function registerCloneTools(server: McpServer, api: WebcakeCmsApi, handle: Handle) {
  server.tool(
    "get_clone_script",
    "Get the capture script for clone_page: run it inside the source page with YOUR browser tool when clone_page can't open the page itself (remote server, no local Chrome, a page behind login).",
    {},
    () => handle(async () => ({ script: CLONE_SCRIPT, probe_script: PROBE_SCRIPT, probe_widths: PROBE_WIDTHS, run: RUN_HINT }))
  );

  server.tool(
    "review_clone",
    `Check a built clone against its source and get what to fix. Both pages are measured the same way at ${REVIEW_WIDTHS.join(" / ")} px: texts found, left edge and width of each text block, font size/weight/colour, top-to-bottom order, each clone section's height against the same stretch of the source, the background behind each text, the large pictures of each section, page height — and layout breakage on the clone the source does not have (see audit_page). Returns a score (0-100) per width and overall, and issues worst first, each with the clone's element_id and the fix in px (position, type, order, section_height, background, missing_image, image_size, page_height, missing_text, and the audit_page kinds). Then fix them on the clone with page_element update_page_element / update_page_elements at that breakpoint (or global_section for header/footer ids), preview_page again for a fresh url and review once more; stop at score >= 90 or after 3 rounds. Pass source_url and clone_url (the preview_page url of the built page, or its live url); a server without a browser answers needs_browser: then evaluate \`script\` in your browser on each page at each width of \`widths\` (load the page at that width) and call again with source and clone set to { "<width>": <result> }.`,
    {
      source_url: z.string().url().regex(/^https?:\/\//i, "http(s) URLs only").describe("The page that was cloned"),
      clone_url: z.string().url().regex(/^https?:\/\//i, "http(s) URLs only").describe("The built clone: its preview_page url (or the live url)"),
      source: z.any().optional().describe("Measurements of the source by `script`: { \"1440\": result, \"768\": result, \"390\": result } (object or JSON string)"),
      clone: z.any().optional().describe("Measurements of the clone, same shape as source"),
      max_issues: z.number().int().min(1).max(60).optional().describe("Issues to return (default 25)"),
    },
    ({ source_url, clone_url, source, clone, max_issues }) =>
      handle(async () => {
        let src = typeof source === "string" ? JSON.parse(source) : source;
        let cln = typeof clone === "string" ? JSON.parse(clone) : clone;
        if (!src || !cln) {
          await assertPublicUrl(source_url);
          await assertPublicUrl(clone_url);
          try {
            src = {}; cln = {};
            for (const w of REVIEW_WIDTHS) {
              src[w] = await captureWithChrome(source_url, w, (page) => page.evaluate(REVIEW_SCRIPT));
              cln[w] = await captureWithChrome(clone_url, w, (page) => page.evaluate(REVIEW_SCRIPT));
            }
          } catch (e: any) {
            if (!String(e?.message).startsWith("NO_BROWSER")) throw e;
            return { needs_browser: true, reason: e.message, script: REVIEW_SCRIPT, widths: REVIEW_WIDTHS,
              next: "For each width in widths: open source_url at that viewport width (height 900), let it load, evaluate script (an async expression returning JSON); same for clone_url. Then review_clone({ source_url, clone_url, source: { \"<width>\": result, … }, clone: { … } })." };
          }
        }
        const review = reviewClone(src, cln, max_issues || 25);
        return {
          ...review,
          next: review.score >= 90 && !review.issues.some((i: any) => i.kind === "missing_text")
            ? "Close to the source. Fix any issue left that is visible, or stop here."
            : "Fix the issues top-down on the clone: position → the element's width / margin (or its row's column widths) at that breakpoint; type → font-size / font-weight / color; order → the row / column layout; section_height → the section's padding, row gaps or image heights; background → the element's background colour / picture; missing_image / image_size → add the picture or set its size; overflow_x / off_screen / text_clipped / text_overlap / image_distorted → as the fix says, at that breakpoint; missing_text → add the text (or un-hide it at that breakpoint). Use page_element update_page_elements with the element_id (global_section for header/footer). Then preview_page for a fresh url and review_clone again.",
        };
      })
  );

  server.tool(
    "audit_page",
    `Check any page for broken layout and get what to fix — a page you built or edited, not only a clone. Measured at ${REVIEW_WIDTHS.join(" / ")} px: the page scrolling sideways and the elements causing it (overflow_x), elements cut off at a screen edge (off_screen), text cut by its box (text_clipped) or shortened with "…" (text_ellipsis), texts overlapping (text_overlap), broken (image_broken) or stretched (image_distorted) pictures, tall empty sections (empty_section), and on a phone text under 12px (small_text) and tap targets under 32px (tap_target). Returns a score (0-100) per width and overall, issues worst first with the builder element_id (on a WebCake page; else \`where\`), the widths it shows at and the fix, plus design hints (type_scale, text_colours, section_padding, long_lines). Fix them with page_element update_page_elements at that breakpoint, preview_page for a fresh url and audit again. Pass url (preview_page url or live url); a server without a browser answers needs_browser: then evaluate \`script\` in your browser on the page at each width of \`widths\` (load the page at that width) and call again with page set to { "<width>": <result> }.`,
    {
      url: z.string().url().regex(/^https?:\/\//i, "http(s) URLs only").describe("The page to check: its preview_page url or live url"),
      page: z.any().optional().describe("Measurements by `script`: { \"1440\": result, \"768\": result, \"390\": result } (object or JSON string)"),
      max_issues: z.number().int().min(1).max(60).optional().describe("Issues to return (default 25)"),
    },
    ({ url, page, max_issues }) =>
      handle(async () => {
        let m = typeof page === "string" ? JSON.parse(page) : page;
        if (!m) {
          await assertPublicUrl(url);
          try {
            m = {};
            for (const w of REVIEW_WIDTHS) m[w] = await captureWithChrome(url, w, (p) => p.evaluate(REVIEW_SCRIPT));
          } catch (e: any) {
            if (!String(e?.message).startsWith("NO_BROWSER")) throw e;
            return { needs_browser: true, reason: e.message, script: REVIEW_SCRIPT, widths: REVIEW_WIDTHS,
              next: "For each width in widths: open url at that viewport width (height 900), let it load, evaluate script (an async expression returning JSON). Then audit_page({ url, page: { \"<width>\": result, … } })." };
          }
        }
        const audit = auditPage(m, max_issues || 25);
        return {
          ...audit,
          next: audit.issues.length
            ? "Fix the issues top-down: each names the element_id, the widths and the fix (at that breakpoint). Use page_element update_page_elements (global_section for header/footer ids), then preview_page for a fresh url and audit_page again. Hints are design consistency: apply them when they fit the design."
            : "No broken layout found. Apply the hints if they fit the design.",
        };
      })
  );

  server.tool(
    "clone_page",
    `Clone a web page into NATIVE sections (text/image/button/form/video/container rows — no embed, no custom code; a list of product cards (picture + price, or linking to /products/…) becomes the store's own grid-product, or slider-product for a slider, with the source's columns, gaps, image ratio, name/price colours and buy button; category tiles linking to /collections/… become grid-category / slider-category, blog cards linking to /blogs/… post-list / slider-post; a linked card or picture keeps its click-through). Pass url (captured with a local Chrome when available) or snapshot (from get_clone_script run in your browser). Layout comes from the real boxes: side-by-side → a row with measured column widths (collapses on tablet/mobile), stacked → a column. Returns an outline, text coverage, fonts, notes on everything approximated or skipped, the validation result and source_ref. Then: build_page({ name, slug, source: source_ref, dry_run:true }) → dry_run:false. rehost_images:true uploads every image to the WebCake CDN first (the storefront shows CDN images only) — do it for a page you will keep. Clone only pages the user owns or may copy; rewrite copy/branding to theirs.`,
    {
      url: z.string().url().regex(/^https?:\/\//i, "http(s) URLs only").optional().describe("Page to clone (public http(s) URL)"),
      snapshot: z.any().optional().describe("Result of the get_clone_script script (object or JSON string), instead of url"),
      width: z.number().int().min(320).max(1920).optional().describe("Capture width in px (default 1440)"),
      skip_chrome: z.boolean().optional().describe("Leave out the source's header/footer/nav (use the site's global ones). Default false"),
      rehost_images: z.boolean().optional().describe("Upload images (and svg icons as PNG) to the WebCake CDN (default false)"),
      screenshots: z.boolean().optional().describe("Return a picture of each source section (default true; false saves ~1k tokens a picture, e.g. when cloning many pages)"),
    },
    async ({ url, snapshot, width, skip_chrome, rehost_images, screenshots }) => {
      const pictures = screenshots !== false;
      let shots: any[] = [];
      const res = await handle(async () => {
        let snap = typeof snapshot === "string" ? JSON.parse(snapshot) : snapshot;
        let out: ReturnType<typeof snapshotToSource> | undefined;
        if (!snap) {
          if (!url) throw new Error("Pass url or snapshot.");
          await assertPublicUrl(url);
          try {
            // Shot while the page is still open, at the width its bands were measured at.
            snap = await captureWithChrome(url, width || 1440, async (page) => {
              const s = await capturePage(page, width || 1440);
              out = snapshotToSource(s, { skipChrome: !!skip_chrome });
              if (pictures) shots = await sectionShots(page, shotRegions(out.bands), width || 1440);
              return s;
            });
          } catch (e: any) {
            if (!String(e?.message).startsWith("NO_BROWSER")) throw e;
            return { needs_browser: true, reason: e.message, next: `Call get_clone_script, then: ${RUN_HINT}` };
          }
        }
        if (!snap || !Array.isArray(snap.sections)) throw new Error("snapshot has no sections — run the get_clone_script script on the page.");
        out ??= snapshotToSource(snap, { skipChrome: !!skip_chrome });
        // No browser here (a snapshot from the caller's): say where each section is, so the caller can shoot them.
        const regions = pictures && !shots.length ? shotRegions(out.bands) : [];
        const referer = snap.url || url;
        // The header/footer go up with the page: a global section made from them shows the same CDN pictures.
        const chromeNodes = Object.values(out.chrome);
        const images = rehost_images ? await rehost({ sections: [...out.source.sections, ...chromeNodes] }, (src) => cdnUpload(api, src, referer)) : undefined;
        const v: any = validatePage(out.source);
        const byCode: Record<string, number> = {};
        for (const w of v.warnings || []) byCode[codeOf(w)] = (byCode[codeOf(w)] || 0) + 1;
        const ref = cachePut(api, `clone ${snap.url || url || ""}`, JSON.stringify(out.source));
        const chrome = Object.fromEntries(Object.entries(out.chrome).map(([role, node]) => [role, `cache:${cachePut(api, `clone ${role} ${snap.url || url || ""}`, JSON.stringify(node))}`]));
        return {
          url: snap.url || url,
          title: snap.title,
          // The slug this page's own links point at on the clone: build it under exactly this slug.
          slug: out.slug,
          is_home: !out.slug,
          ...(chromeNodes.length ? { chrome, chrome_note: "The source's header / nav / footer as sections (left out of the page when skip_chrome). Make the site's global ones from them once every page exists: global_section create_global_section({ type: 'header' | 'section' (nav) | 'footer', name, section: <the ref>, dry_run:false }); it embeds them in every page. Refs expire in 10 min: clone the page again for fresh ones." } : {}),
          stats: out.stats,
          outline: outline(out.source.sections, out.roles),
          fonts: out.fonts,
          ...(out.notes.length ? { notes: out.notes } : {}),
          ...(images ? { images: { hosted: images.hosted, ...(images.failed.length ? { failed: images.failed.slice(0, 20), failed_count: images.failed.length, note: "These could not be uploaded, so they were taken out of the page (an image element removed, a background left with its colour); the page builds as is. To restore one: upload_images([src]) after fixing it, then update_page_element on the listed element ids (the parent of a removed image)." } : {}) } } : { images: { external: out.images.length, note: out.images.length ? "Not on the CDN yet — the storefront won't show them. Re-run with rehost_images:true for a page you keep." : undefined } }),
          validation: { valid: v.valid, errors: (v.errors || []).slice(0, 8), warnings_by_code: byCode },
          source_ref: `cache:${ref}`,
          ...(shots.length ? { screenshots: `${shots.filter((c) => c.type === "image").length} pictures of the source follow (an overview, then each section labelled with the outline's #n): read colours, pictures, spacing and what the measure missed from them, and compare the built page (preview_page) with them.` } : {}),
          ...(regions.length ? { shot_regions: regions, shot_note: `Where each outline section sits on the source (CSS px at ${snap.viewport?.w || width || 1440}px wide): screenshot these areas of the source page in your browser to see what to match.` } : {}),
          next: `${(v.errors || []).some((e: string) => e.startsWith("[IMAGE_HOST]")) ? "Images are not on the WebCake CDN yet (IMAGE_HOST blocks the save): run clone_page again with rehost_images:true. Then " : ""}build_page({ name, slug: "${out.slug || "<home: is_homepage true>"}", source: "cache:${ref}", dry_run: true }) then dry_run:false. Set the site fonts to ${out.fonts.slice(0, 2).join(" / ") || "the source's"} if they differ; rewrite the copy for the user's brand. The ref expires in 10 min (read it with read_cached_result).`,
        };
      });
      return shots.length && !res.isError ? { content: [...res.content, ...shots] } : res;
    }
  );
}
