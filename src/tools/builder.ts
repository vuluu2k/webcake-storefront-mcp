import { randomUUID } from "node:crypto";
import { checkSiteCode, codeGuard } from "../builder/native-first.js";
import { PAGE_CODE_ARG, writePageCode } from "./page-code.js";
import { PAGE_CODE_BUDGET, codeTargets, lintPageCode, mergePageCode, type PageCode } from "../builder/page-code.js";
import { elementSchema, suggestType, keyReference, relationsOf } from "../builder/element-schema.js";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { WebcakeCmsApi } from "../api.js";
import type { Handle } from "../server.js";
import { BUILD_GUIDE } from "../builder/guide.js";
import { getCached } from "./result-cache.js";
import { repairSource } from "../builder/repair.js";
import { kindOfPage, loadPageContext } from "./page-context.js";
import { PAGE_SCHEMA } from "../builder/page-schema.js";
import { listElements, getElement, buildElement } from "../builder/catalog.js";
import { describeEventsCatalog } from "../builder/events.js";
import { describeBindingsCatalog } from "../builder/bindings.js";
import { pagesMeta, pageWithSource } from "./page-read.js";
import {
  buildSection,
  buildRow,
  newPageSkeleton,
  validatePage,
  addedErrors,
  finalizeForRender,
  walk,
  reassignIds,
} from "../builder/page.js";

// Recursive spec for new_section / build_page children.
const elementSpec = z.object({
  type: z.string().describe("Element type (see list_elements)"),
  opts: z.record(z.string(), z.any()).optional().describe("Factory opts: { style, config, specials, text, src, width, height, ... }"),
  children: z.array(z.any()).optional().describe("Nested child specs (same shape) for container types"),
  layout: z.enum(["row", "column"]).optional().describe("How this node's children are laid out: 'row' = side by side (responsive columns, auto-collapses on tablet/mobile), 'column' = stacked top-to-bottom (default). Use 'row' on a container to make feature cards / category tiles / footer columns / 2-col hero."),
  rowGap: z.number().optional().describe("Vertical gap (px) between stacked children / wrapped rows"),
  columnGap: z.number().optional().describe("Horizontal gap (px) between columns (layout:'row' only)"),
  colWidths: z.array(z.any()).optional().describe("layout:'row' only — explicit per-column unit objects (length = #children), e.g. [{unit:'fr',value:2},{unit:'fr',value:1}] for a 2:1 split. Default: equal columns."),
  collapse: z.record(z.string(), z.number()).optional().describe("layout:'row' only — columns to show per breakpoint, e.g. {bp3:2,bp4:1}. Default: tablet 2, mobile 1."),
  hug: z.boolean().optional().describe("layout:'row' only — content-sized columns (max-content) at every breakpoint: a menu, pills, a button group, icon links. Give text children config.widthUnit:'auto'."),
  autoRows: z.boolean().optional().describe("Stacked children: rows sized by their content instead of a px minimum from each child's height — no gaps when fonts/images render shorter (cards, accordion bodies)."),
});

/** A source object, its JSON, or "cache:<id>" — a source parked by clone_page. */
function parseSource(src: any, api: WebcakeCmsApi): any {
  if (src == null) return null;
  if (typeof src === "string" && src.startsWith("cache:")) {
    const hit = getCached(api, src.slice(6));
    if (!hit) throw new Error(`${src} expired or unknown — run clone_page again.`);
    return JSON.parse(hit.text);
  }
  return typeof src === "string" ? JSON.parse(src) : src;
}

function newPageId(res: any): string | null {
  return (res && res.data && res.data.id) || (res && res.id) || null;
}

// BuilderX page kinds. The numeric `type` is what the backend stores (PAGE_TYPE in
// builderx_spa); SPECIAL kinds also require a site-level data-source flag enabled on
// site.settings, otherwise components that bind to store/customer/blog data render
// with null bindings. build_page sets both for you.
// Page kind → numeric backend type. Exported so create_page maps the same way (the backend
// type is numeric 1–7, NOT a string).
export const PAGE_TYPE_NUM: Record<string, number> = {
  main: 1, store: 2, member: 3, blog: 4, custom: 5, error: 6, maintain: 7,
};
export const PAGE_TYPE_FLAG: Record<string, string> = {
  store: "use_store", member: "use_member", blog: "use_blog",
  error: "use_error", maintain: "use_maintain",
};
export const PAGE_KINDS = ["main", "store", "member", "blog", "custom", "error", "maintain"] as const;

/** Page kinds a site only ever has ONE of. The homepage is `main`, and the storefront
 *  resolves exactly one `error` / `maintain` page — a second one just shadows the first,
 *  so creating it is always a mistake. `store` / `member` / `blog` are NOT here: a site
 *  legitimately has several of each (cart + checkout + collections…, login + register…),
 *  they are kept unique by SLUG instead. `custom` is unlimited. */
export const SINGLETON_PAGE_KINDS: readonly string[] = ["main", "error", "maintain"];

export type PageCreateConflict = {
  error: string;
  existing_page: { id: string; name: string; slug: string | null; type: number | null; is_homepage: boolean };
};

function briefPage(p: any) {
  return { id: p.id, name: p.name, slug: p.slug ?? null, type: p.type ?? null, is_homepage: !!p.is_homepage };
}

/** Guard run before CREATING a page, so the agent edits the existing page instead of
 *  piling up duplicates the storefront will never route to. Two rules:
 *    1. singleton kinds (main/error/maintain, incl. `is_homepage`) — one per site;
 *    2. every other kind — the slug must be free (the backend has a (site_id, slug)
 *       unique index, so a duplicate slug fails there anyway, just with a vaguer error).
 *  `custom` pages stay unlimited as long as their slugs differ.
 *  Returns null when the page may be created. A failed lookup never blocks the create. */
export async function checkPageCreateConflict(
  api: WebcakeCmsApi,
  { kind, slug, is_homepage }: { kind?: string; slug?: string | null; is_homepage?: boolean },
): Promise<PageCreateConflict | null> {
  let pages: any[];
  try {
    pages = await pagesMeta(api);
  } catch {
    return null;
  }
  if (!Array.isArray(pages)) return null;

  const singleton = is_homepage ? "main" : kind;
  if (singleton && SINGLETON_PAGE_KINDS.includes(singleton)) {
    const typeNum = PAGE_TYPE_NUM[singleton];
    const found = pages.find((p) => (singleton === "main" ? !!p.is_homepage || p.type === typeNum : p.type === typeNum));
    if (found) {
      return {
        error:
          `This site already has a '${singleton}' page ("${found.name}"), and only one is allowed — ` +
          `only 'custom' pages can be created repeatedly. Edit page ${found.id} instead ` +
          `(replace_page_source / add_section / update_page), or create a 'custom' page.`,
        existing_page: briefPage(found),
      };
    }
  }

  const cleanSlug = normalizeSlug(slug ?? undefined);
  if (cleanSlug) {
    const found = pages.find((p) => p.slug === cleanSlug);
    if (found) {
      return {
        error:
          `This site already has a page at slug "${cleanSlug}" ("${found.name}"). Slugs are unique per site — ` +
          `edit page ${found.id} instead (replace_page_source / add_section / update_page), or pick another slug.`,
        existing_page: briefPage(found),
      };
    }
  }

  return null;
}

/** Build the page.settings.seo block from simple inputs (the real shape; tokens like
 *  {{name_page}} / {{name_site}} are resolved by the storefront). */
export function buildPageSeo(seo: any = {}): any {
  const out: any = {};
  if (seo.title) out.title = seo.title;
  if (seo.description) out.description = seo.description;
  if (seo.keyword) out.keyword = seo.keyword;
  if (seo.favicon) out.favicon = seo.favicon;
  if (seo.thumbnail) out.thumbnail = seo.thumbnail;
  // Open Graph mirrors title/description/thumbnail when not given explicitly.
  if (seo.title || seo.og_title) out.og_title = seo.og_title || seo.title;
  if (seo.description || seo.og_description) out.og_description = seo.og_description || seo.description;
  if (seo.thumbnail) out.og_image = seo.thumbnail;
  // Advanced ("SEO nâng cao") — same keys the editor's SeoDrawer writes; passed through as-is.
  for (const k of ["thumbnail_alt", "author", "canonical", "og_site_name", "og_type", "og_url", "robots", "site_markup", "site_name_markup", "hidden_meta_tags"])
    if (seo[k] !== undefined) out[k] = seo[k];
  if (seo.markups) out.markups = seo.markups.map((m: any) => ({ id: m.id || randomUUID(), name: m.name, code: m.code }));
  return out;
}

/** Apply name / homepage / slug / settings / SEO to a page. The backend's update_page is a cond:
 *  is_homepage → only that; name → only the name; otherwise slug + settings, where settings is
 *  REPLACED (omitted → stored as "null", wiping page_mask/seo). So: one call per branch, and the
 *  last call always resends the page's current settings with the changes merged in. */
export async function applyPageMeta(
  api: WebcakeCmsApi,
  pageId: string,
  { name, slug, is_homepage, settings, seo }: { name?: string; slug?: string | null; is_homepage?: boolean; settings?: any; seo?: any },
) {
  if (is_homepage) await api.updatePage(pageId, { is_homepage: true });
  const seoBlock = seo ? buildPageSeo(seo) : {};
  if (slug || settings || Object.keys(seoBlock).length || name != null) {
    // metadata only (an older backend ignores the flag and sends the sources anyway)
    const list = await pagesMeta(api);
    let cur = (Array.isArray(list) ? list : []).find((p: any) => p.id === pageId)?.settings;
    if (typeof cur === "string") try { cur = JSON.parse(cur); } catch { cur = null; }
    if (!cur || typeof cur !== "object") cur = {};
    const next = { ...cur, ...(settings || {}) };
    if (Object.keys(seoBlock).length) next.seo = { ...(next.seo || {}), ...seoBlock };
    // Renaming (update_name_page) decodes page.settings and splits seo.title on "|": it 500s on a
    // page with no settings or no seo.title, i.e. every page create_page makes. Give it the
    // editor's default title first (builderx_spa utils/editor_v2/seo.js DEFAULT_TITLE).
    const needsTitle = name != null && typeof next.seo?.title !== "string";
    if (needsTitle) next.seo = { ...(next.seo || {}), title: "{{name_page}} | {{name_site}}" };
    if (slug || settings || Object.keys(seoBlock).length || needsTitle)
      await api.updatePage(pageId, { ...(slug ? { slug } : {}), settings: next });
  }
  if (name != null) await api.updatePage(pageId, { name });
}

/** Normalize a page slug to what the storefront matches on. The storefront routes by the
 *  RAW path segment (e.g. "/cart" → path ["cart"]) and looks up `page.slug == "cart"`, so a
 *  stored slug WITH a leading "/" (e.g. "/cart") never matches and the page 404s. The homepage
 *  is matched by `is_nil(slug)`, so an empty/"/" slug must become "no slug" (undefined) — never
 *  stored as "". Strips leading/trailing slashes; returns undefined for the homepage/blank case. */
export function normalizeSlug(slug?: string | null): string | undefined {
  if (!slug) return undefined;
  const s = String(slug).trim().replace(/^\/+/, "").replace(/\/+$/, "");
  return s.length ? s : undefined;
}

export function registerBuilderTools(server: McpServer, api: WebcakeCmsApi, handle: Handle) {
  server.tool(
    "get_build_guide",
    "Get the BuilderX page authoring guide: page shape, the grid layout model, styling, breakpoints, forms/data, and the build workflow. Read this before building or heavily editing a page.",
    {},
    () => handle(async () => ({ guide: BUILD_GUIDE }))
  );

  server.tool(
    "get_page_schema",
    "Get the authoritative JSON Schema (Draft 2020-12) for a page source `{ sections: [...] }` — the structural contract for every node (id/type/specials/runtime{style,config}/children/events/bindings) in the CSS-grid model. Use it as the shape to emit; validate_page enforces the semantic rules.",
    {},
    () => handle(async () => PAGE_SCHEMA)
  );

  server.tool(
    "list_elements",
    "List all BuilderX element/component types you can place on a page, grouped by category with a one-line summary and whether each is a container.",
    {},
    () => handle(async () => listElements())
  );

  server.tool(
    "get_element",
    "Get the full detail of an element type: category, container flag, summary, KEYS — one line per specials/config key the published renderer reads (`key: meaning · type · one of a|b (enforced) / e.g. a|b · default x`; style config of one part folded as `part{Color,FontSize=14,…}`), no_effect = keys no render code reads (don't set them), ATTRIBUTES (events, dataset binding targets, notes), RELATIONS (where it sits / what it holds on real pages, render context it takes from or gives to neighbours — e.g. fields styled by their form — and NOT RENDERED types), PARENTS when it must sit inside a given container, and a live skeleton node (the authoritative default shape) you can copy and edit. Read this before authoring/editing an element so you set the right keys.",
    {
      type: z.string().describe("Element type, e.g. 'text', 'button', 'grid-product'"),
    },
    ({ type }) =>
      handle(async () => {
        const el: any = getElement(type);
        if (el.error) {
          const guess = suggestType(type);
          return guess ? { ...el, did_you_mean: guess } : el;
        }
        const parents = elementSchema(type)?.parents;
        // attributes.specials/config/more_* are folded into `keys` (one line per key).
        const { specials: _s, more_specials: _ms, config: _c, more_config: _mc, ...attributes } = el.attributes || {};
        const relations = relationsOf(type);
        return { ...el, attributes, ...(parents ? { parents } : {}), ...(relations ? { relations } : {}), keys: keyReference(type) };
      })
  );

  server.tool(
    "list_events",
    "List every interaction EVENT you can attach to a node: the triggers (eventName: click/hover/success/submit/…) and the actions (open_page, scroll_to, toggle, open_popup, add_to_cart, buy_now, phone_call, open_link, …) with the exact extra fields each action needs. Attach via new_element/new_section opts.events (ids are auto-minted, e.g. opts.events=[{ action:'add_to_cart', open_page:'cart' }]).",
    {},
    () => handle(async () => describeEventsCatalog())
  );

  server.tool(
    "list_bindings",
    "List every dynamic-data BINDING target: the datasets (product, cart_item, order, order_item, post, category, customer, customer_address, …) and their exact field names ('product::product_price', …), which page type each needs (store/member/blog), and how repeater children (grid-product, cart-items, post-list) bind per-item. Attach via new_element opts.bindings (ids auto-minted, e.g. opts.bindings=[{ target:'product::product_price' }]).",
    {},
    () => handle(async () => describeBindingsCatalog())
  );

  server.tool(
    "new_element",
    "Build a single structurally-valid element node from the real builder factory. Returns the node — edit its specials/style, then place it in a section's children.",
    {
      type: z.string().describe("Element type (see list_elements)"),
      opts: z.record(z.string(), z.any()).optional().describe("Factory opts: { text, src, width, height, style, config, specials, events, bindings, responsive, align }. align = horizontal placement in the grid cell: 'left'|'center'|'right'|'fill' (works on any element; buttons are content-width+centred by default — use align:'fill' to span the column)."),
    },
    ({ type, opts }) => handle(async () => buildElement(type, opts || {}))
  );

  server.tool(
    "new_section",
    `Build a complete section node with children laid out in the builder's vertical grid.
Pass an array of element specs; each child is stacked top-to-bottom. Nest containers via the child's own 'children'.
Example children: [{ "type":"text", "opts":{"text":"Welcome","style":{"fontSize":"40px"}} }, { "type":"button", "opts":{"text":"Shop now"} }]`,
    {
      children: z.array(elementSpec).default([]).describe("Child element specs, stacked vertically in the section"),
      section_opts: z.record(z.string(), z.any()).optional().describe("Optional factory opts for the section node itself"),
    },
    ({ children, section_opts }) => handle(async () => buildSection(children || [], section_opts || {}))
  );

  server.tool(
    "new_row",
    `Build a multi-column ROW container: children laid out SIDE BY SIDE (not stacked).
This is how real pages build feature cards, category tiles, footer columns, a 2-col hero, etc.
The row is RESPONSIVE — it auto-collapses to fewer columns on tablet/mobile (default tablet 2, mobile 1) so cards never become cramped slivers.
Place the returned node as a child inside a section (section children still stack vertically; nest a row for horizontal layout).
Example children: [{ "type":"container", "children":[{"type":"image","opts":{...}},{"type":"text","opts":{...}}] }, { ... }, { ... }]`,
    {
      children: z.array(elementSpec).default([]).describe("Child specs, one per column (laid out left-to-right)"),
      column_gap: z.number().optional().describe("Horizontal gap (px) between columns (default 24)"),
      row_gap: z.number().optional().describe("Vertical gap (px) between wrapped rows (default 24)"),
      col_widths: z.array(z.any()).optional().describe("Explicit per-column unit objects (length = #children), e.g. [{unit:'fr',value:2},{unit:'fr',value:1}]. Default: equal columns."),
      collapse: z.record(z.string(), z.number()).optional().describe("Columns to show per breakpoint, e.g. {bp3:2,bp4:1}. Default: tablet 2, mobile 1."),
      hug: z.boolean().optional().describe("Content-sized columns (max-content): a menu, pills, a button group — not cards"),
      container_opts: z.record(z.string(), z.any()).optional().describe("Optional factory opts for the row container node itself (e.g. { style:{...} })"),
    },
    ({ children, column_gap, row_gap, col_widths, collapse, hug, container_opts }) =>
      handle(async () =>
        buildRow(children || [], {
          columnGap: column_gap,
          rowGap: row_gap,
          colWidths: col_widths,
          collapse,
          hug,
          containerOpts: container_opts || {},
        })
      )
  );

  server.tool(
    "new_page_skeleton",
    "Return an empty but valid page source: { sections: [] }. Add sections built with new_section, then save with build_page.",
    {},
    () => handle(async () => newPageSkeleton())
  );

  server.tool(
    "validate_page",
    "Validate a page source ({ sections: [...] }) against every element's schema. Each message reads `[CODE] #id (type) where: problem → fix`. errors block saving (duplicate/missing ids, renderer-crash shapes…); warnings render wrong (UNKNOWN_KEY invented/misspelled key, STYLE_KEY not a CSS property, TYPE_MISMATCH, BAD_VALUE outside the allowed values, BAD_PARENT, OUTSIDE_FORM, FIELD_NAME, EVENT/BINDING problems…). Repeated warnings are collapsed per code; summary.by_code counts all. Always run this before build_page and fix by code.",
    {
      source: z.any().describe("Page source object or JSON string"),
      page_id: z.string().optional().describe("Judge it as that page's save would: its kind + the site's popups / global sources (dangling event targets and record bindings become errors)"),
      page_kind: z.enum(["main", "store", "member", "blog", "custom", "error", "maintain"]).optional().describe("Page kind when there is no page yet (build_page type)"),
    },
    ({ source, page_id, page_kind }) =>
      handle(async () => {
        // Judge what a save would store: saves repair the one-answer mistakes first (fixed).
        const parsed = structuredClone(parseSource(source, api));
        const fixed = repairSource(parsed);
        // With page_id / page_kind it is judged like a save: popups + global sources + page kind.
        let kind: string | undefined = page_kind;
        if (page_id) {
          const list = await pagesMeta(api);
          kind ??= kindOfPage((Array.isArray(list) ? list : []).find((p: any) => p.id === page_id));
        }
        const ctx = page_id || page_kind ? await loadPageContext(api, kind) : {};
        return { ...validatePage(parsed, undefined, ctx), ...(fixed.length ? { fixed, fixed_note: "applied automatically by every save" } : {}) };
      })
  );

  server.tool(
    "build_page",
    `Create a brand-new page AND set its full content source in one step.
Two-step safety: call with dry_run=true (default) to validate and preview, then dry_run=false to actually create + save.
The source must be { sections: [...] } — build sections with new_section. Validation errors block the real save.
ONE page per site for type main (homepage) / error / maintain, and slugs are unique per site: a duplicate is refused (dry_run reports blocked:true) and you get the existing page_id to edit instead. Only 'custom' pages can be created over and over.`,
    {
      name: z.string().describe("Page name"),
      slug: z.string().describe("URL slug WITHOUT a leading slash, e.g. 'about', 'collections', 'cart'. A leading '/' is stripped automatically (the storefront matches the bare path segment, so '/cart' would 404). Store pages MUST use the conventional slugs: category='collections', product detail='products', cart='cart', checkout='checkout', thank-you='complete'. The homepage needs no slug (pass is_homepage:true)."),
      source: z.any().describe("Full page source { sections: [...] } (object or JSON string), or the source_ref \"cache:clone-<id>\" from clone_page"),
      type: z
        .enum(PAGE_KINDS)
        .optional()
        .describe(
          "Page kind. SPECIAL pages need a site data-source enabled — build_page does this automatically: store→use_store (product/cart bindings), member→use_member (customer/order bindings), blog→use_blog, error→use_error, maintain→use_maintain. 'main'/'custom' need nothing. Omit for a normal content page (defaults to 'main' for the homepage).",
        ),
      is_homepage: z.boolean().default(false).describe("Set as the site homepage"),
      seo: z
        .object({
          title: z.string().optional().describe("SEO/browser title. Tokens allowed: {{name_page}}, {{name_site}}, {{name_product}}, {{name_category}}."),
          description: z.string().optional().describe("Meta description (~155 chars)."),
          keyword: z.string().optional().describe("Comma-separated keywords."),
          favicon: z.string().optional().describe("Favicon URL (hosted)."),
          thumbnail: z.string().optional().describe("Social/OG share image URL (hosted)."),
        })
        .optional()
        .describe("SEO for this page → settings.seo. Without it the page publishes with an EMPTY title/description. For a store page a good default title is '{{name_product}} | {{name_site}}' (product) or '{{name_category}} | {{name_site}}' (category)."),
      custom_code: PAGE_CODE_ARG,
      native_gap: z.string().min(30).optional().describe("Only if custom_code is refused and no native way exists: the need, what you checked, what it lacks."),
      dry_run: z.boolean().default(true).describe("Preview+validate only (true) or create+save (false)"),
    },
    ({ name, slug, source, type, is_homepage, seo, custom_code, native_gap, dry_run }) =>
      handle(async () => {
        const parsed = parseSource(source, api);
        const fixed = repairSource(parsed);
        const validation: any = validatePage(parsed, undefined, await loadPageContext(api, type || (is_homepage ? "main" : undefined)));
        // Per-page code is judged against THIS source before anything is created.
        const pageCode = custom_code ? (Object.fromEntries(Object.entries(custom_code).filter(([, v]) => v !== undefined)) as PageCode) : undefined;
        const codeCheck = pageCode ? lintPageCode(mergePageCode({}, pageCode).after, codeTargets(parsed).ids) : undefined;
        const codeBlock = pageCode ? codeGuard(checkSiteCode({}, mergePageCode({}, pageCode).after, { label: "Page", budget: PAGE_CODE_BUDGET }), native_gap) : null;
        if (codeCheck?.errors.length) validation.valid = false;

        // Resolve numeric page type + the site data-source flag a special page needs.
        const kind = type || (is_homepage ? "main" : undefined);
        const typeNum = kind ? PAGE_TYPE_NUM[kind] : undefined;
        const requiredFlag = kind ? PAGE_TYPE_FLAG[kind] : undefined;
        // Strip a leading "/" — the storefront matches `page.slug == "<segment>"` (no slash),
        // so "/cart" would 404. Homepage (blank/"/") → undefined (matched by is_nil(slug)).
        const cleanSlug = normalizeSlug(slug);

        // Only 'custom' pages may be created over and over; singleton kinds and taken
        // slugs must be edited in place instead of duplicated.
        const conflict = await checkPageCreateConflict(api, { kind, slug: cleanSlug, is_homepage });

        if (dry_run) {
          return {
            dry_run: true,
            ...(conflict ? { blocked: true, conflict } : {}),
            ...(fixed.length ? { fixed } : {}),
            validation,
            ...(pageCode ? { custom_code: { errors: codeCheck!.errors, warnings: codeCheck!.warnings, ...(codeBlock ? { blocked: codeBlock } : {}) } } : {}),
            request: { name, slug: cleanSlug ?? null, type: kind ?? null, page_type_num: typeNum ?? null, is_homepage, sections: (parsed && parsed.sections || []).length },
            will_enable_feature: requiredFlag ?? null,
            renders_at_breakpoints: ["bp1", "bp2", "bp3", "bp4"],
            hint: conflict
              ? conflict.error
              : validation.valid
              ? `Looks valid. On save, every node's runtime is expanded into the bp1..bp4 keys the storefront renders. Call again with dry_run=false to create and save the page.${requiredFlag ? ` Will also enable site.settings.${requiredFlag} so its data bindings resolve.` : ""}`
              : "Fix the errors above before saving.",
          };
        }

        if (conflict) {
          return { error: conflict.error, existing_page: conflict.existing_page };
        }

        if (!validation.valid) {
          return { error: "Validation failed — not saving.", validation, ...(codeCheck?.errors.length ? { custom_code_errors: codeCheck.errors } : {}) };
        }
        if (codeBlock) return codeBlock;

        // A special page is useless if its site data-source flag is off (bindings
        // return null). Enable it BEFORE creating the page so the page works on first load.
        let feature: { changed: boolean; flag: string } | null = null;
        if (requiredFlag) {
          try {
            feature = await api.enableSiteFeature(requiredFlag);
          } catch (e) {
            return { error: `Could not enable site.settings.${requiredFlag} (needed for a '${kind}' page). ${(e as any)?.message ?? e}` };
          }
        }

        // Expand runtime -> bp1..bp4 so the saved source actually renders on the storefront.
        finalizeForRender(parsed, await api.getSiteBreakpoints(), await api.getSiteDefaultGrid());

        // createPage saves the page AND its source in one call (source is required there).
        const created = await api.createPage({ name, source: parsed, ...(typeNum != null ? { type: typeNum } : {}) });
        const pageId = newPageId(created);
        if (!pageId) {
          return { error: "Page created but no id was returned.", created };
        }
        // slug / homepage / SEO are not applied at create — set them via update_page.
        const metaWarning = await applyPageMeta(api, pageId, { slug: cleanSlug, is_homepage, seo }).then(
          () => undefined,
          (e) => `Page saved, but slug/homepage/SEO failed: ${e?.message ?? e}`,
        );
        const codeSaved = pageCode
          ? await writePageCode(api, pageId, pageCode, { native_gap, dry_run: false }).catch((e: any) => ({ error: `Page saved, but its custom code failed: ${e?.message ?? e}` }))
          : undefined;
        return {
          success: true,
          page_id: pageId,
          name,
          slug: cleanSlug ?? null,
          page_type: kind ?? null,
          ...(feature ? { data_source: { flag: feature.flag, newly_enabled: feature.changed } } : {}),
          stats: validation.stats,
          ...(fixed.length ? { fixed } : {}),
          ...(codeSaved ? { custom_code: codeSaved } : {}),
          ...(metaWarning || created?.css_error ? { warning: [metaWarning, created?.css_error].filter(Boolean).join(" ") } : {}),
        };
      })
  );

  const templateRoot = (t: any) => {
    try {
      return JSON.parse(t.source || "null");
    } catch {
      return null;
    }
  };

  server.tool(
    "list_section_templates",
    `Browse the designer-made section library (the editor's template picker): ready, styled blocks (hero, product showcase, testimonials, footer…) to start from instead of composing from scratch.
No args → categories. With category_id and/or term → templates { id, name, thumbnail, kind }. Look at a thumbnail with invoke_tool('read_image', { url }), then insert a kind:"section" template with add_section({ page_id, template:{ category_id, id } }) and restyle it to the brand.`,
    {
      category_id: z.string().optional().describe("Category id (from the no-arg call)"),
      term: z.string().optional().describe("Search template names"),
      page: z.number().optional().describe("Page (default 1)"),
      limit: z.number().optional().describe("Per page (default 12)"),
    },
    ({ category_id, term, page, limit }) =>
      handle(async () => {
        if (!category_id && !term) {
          const res: any = await api.listTemplateCategories();
          const cats = res?.templates ?? res?.data?.templates ?? res?.data ?? [];
          return { categories: (Array.isArray(cats) ? cats : []).map((c: any) => ({ id: c.id, name: c.name })) };
        }
        const res: any = await api.listTemplates({ id: category_id, term, page: page || 1, limit: limit || 12 });
        const data = res?.data ?? res;
        return {
          templates: (data?.templates || []).map((t: any) => {
            const root = templateRoot(t);
            return { id: t.id, name: t.name, thumbnail: t.thumbnail, kind: root?.type === "section" ? "section" : root?.type || "unknown" };
          }),
          page: data?.page,
          total: data?.total_entries,
        };
      })
  );

  server.tool(
    "add_section",
    `Append a section to an EXISTING page's source. Reads the current source, appends your section, validates, and (when dry_run=false) saves.
The section is re-id'd to avoid collisions. Pass a section built with new_section, OR template:{ category_id, id } to insert a library section (list_section_templates).
Two-step safety: dry_run=true (default) previews; dry_run=false saves.`,
    {
      page_id: z.string().describe("Target page id"),
      section: z.any().optional().describe("A section node (from new_section) — object or JSON string"),
      template: z
        .object({ category_id: z.string().optional(), id: z.string() })
        .optional()
        .describe("Insert a library section instead (ids from list_section_templates)"),
      dry_run: z.boolean().default(true).describe("Preview only (true) or save (false)"),
    },
    ({ page_id, section, template, dry_run }) =>
      handle(async () => {
        if (template) {
          // No get-by-id route: page through the category until the template turns up.
          let found: any = null;
          for (let p = 1; p <= 10 && !found; p++) {
            const res: any = await api.listTemplates({ id: template.category_id, page: p, limit: 50 });
            const list = (res?.data ?? res)?.templates || [];
            found = list.find((t: any) => t.id === template.id);
            if (list.length < 50) break;
          }
          if (!found) return { error: `Template "${template.id}" not found${template.category_id ? " in that category" : ""}.` };
          section = templateRoot(found);
        }
        if (!section) return { error: "Pass a section (from new_section) or a template { category_id, id }." };
        const got = await pageWithSource(api, page_id);
        const page = got?.page;
        if (!page) return { error: `Page "${page_id}" not found.` };

        const source: any = parseSource(page.source && page.source.source, api) || newPageSkeleton();
        const stored = structuredClone(source); // the version read: the write sends only the new section
        if (!Array.isArray(source.sections)) source.sections = [];

        const sectionNode = reassignIds(parseSource(section, api));
        if (!sectionNode || sectionNode.type !== "section") {
          return { error: "Provided 'section' is not a section node (type must be 'section')." };
        }

        const fixed = repairSource({ sections: [sectionNode] });
        source.sections.push(sectionNode);
        const before = { sections: source.sections.slice(0, -1) };
        const ctx = await loadPageContext(api, kindOfPage(page));
        const validation: any = validatePage(source, before, ctx);
        // Only what THIS section adds blocks: an old defect elsewhere must not stop an append.
        const added = addedErrors(source, before, ctx);
        validation.valid = added.length === 0;
        if (added.length) validation.added_errors = added;

        if (dry_run) {
          return {
            dry_run: true,
            page_id,
            section_id: sectionNode.id,
            ...(fixed.length ? { fixed } : {}),
            validation,
            total_sections: source.sections.length,
            hint: validation.valid ? "Call again with dry_run=false to save." : "Fix errors before saving.",
          };
        }

        if (!validation.valid) return { error: "Validation failed — not saving.", validation };

        // Expand the newly-added section's runtime -> bp1..bp4 (existing sections are
        // already in breakpoint shape and are left untouched).
        finalizeForRender(source, await api.getSiteBreakpoints(), await api.getSiteDefaultGrid());
        const saved = await api.updatePageSource(page_id, { source }, { base: got?.version, before: stored });
        return {
          success: true,
          page_id,
          section_id: sectionNode.id,
          total_sections: source.sections.length,
          ...(fixed.length ? { fixed } : {}),
          page_source_id: saved && saved.data && saved.data.id,
        };
      })
  );
}
