import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { WebcakeCmsApi } from "../api.js";
import type { Handle, McpResult } from "../server.js";

import { registerContextTools } from "./context.js";
import { registerCmsFileTools } from "./cms-files.js";
import { registerPageTools } from "./pages.js";
import { registerCollectionTools } from "./collections.js";
import { registerArticleTools } from "./articles.js";
import { registerCustomerTools } from "./customers.js";
import { registerAutomationTools } from "./automation.js";
import { registerProductTools } from "./products.js";
import { registerCatalogWriteTools } from "./catalog-write.js";
import { registerOrderTools } from "./orders.js";
import { registerSiteStyleTools } from "./site-style.js";
import { registerAppTools } from "./apps.js";
import { registerReviewTools } from "./reviews.js";
import { registerAppointmentTools } from "./appointment.js";
import { registerSiteConfigTools } from "./site-config.js";
import { registerMarketingTools } from "./marketing.js";
import { registerMultilingualTools } from "./multilingual.js";
import { registerAppsExtraTools } from "./apps-extra.js";
import { registerPromotionTools } from "./promotions.js";
import { registerComboTools } from "./combos.js";
import { registerGlobalSourceTools } from "./global-sources.js";
import { registerGlobalSectionTools } from "./global-sections.js";
import { registerGlobalSectionWriteTools } from "./global-section-write.js";
import { registerResultCacheTools } from "./result-cache.js";
import { registerImageTools } from "./images.js";
import { registerBuilderTools } from "./builder.js";
import { registerBuilderExtraTools } from "./builder-extras.js";
import { registerPageDraftTools } from "./page-draft.js";
import { registerSitePlanTools } from "./site-plans.js";
import { registerApiGatewayTools } from "./api-gateway.js";
import { registerPageCodeTools } from "./page-code.js";
import { registerCloneTools } from "./clone.js";
import { getConfirmMode } from "./context.js";
import { readFileSync } from "node:fs";
import { FAMILIES, familyTool, exampleArgs } from "./families.js";

/** Tool names folded into api_get / api_call → their route (invoke_tool points callers there). */
const retired: Record<string, string> = (() => {
  try {
    return JSON.parse(readFileSync(new URL("./retired-tools.json", import.meta.url), "utf8"));
  } catch {
    return {};
  }
})();

type RegisterFn = (server: any, api: WebcakeCmsApi, handle: Handle, opts: any) => void;

/** Tool groups. `core` groups load natively; the rest are reached via search_tools + invoke_tool. */
export const GROUPS: { name: string; title: string; desc: string; core?: boolean }[] = [
  { name: "session", title: "Session & apps", core: true, desc: "Connection context, site switch/create, apps, cached results, the backend API gateway (api_find / api_get / api_call)" },
  { name: "web", title: "Page building", core: true, desc: "Pages, elements, drafts, global sources/sections, site code, themes, images, validate/build/publish" },
  { name: "store", title: "Store", core: true, desc: "Products, categories, collections, orders, promotions, combos" },
  { name: "content", title: "Content & customers", core: true, desc: "Blog articles, customers, CMS files / HTTP functions" },
  { name: "site_config", title: "Site configuration", desc: "Site settings (merged safely), font groups, site plans/subscriptions (gói cước), site counts" },
  { name: "marketing", title: "Marketing & CRM", desc: "Create contacts, customer tags and tag assignment" },
  { name: "i18n", title: "Multilingual", desc: "Translations for products/categories/articles/etc. and their SEO" },
  { name: "appointment", title: "Appointment booking", desc: "Create and update booking calendars (weekly hours, overrides)" },
  { name: "reviews", title: "Product reviews", desc: "List, read and write product reviews" },
  { name: "apps_advanced", title: "Advanced apps", desc: "Create a course (course app)" },
  { name: "automation", title: "Automation", desc: "Marketing automations and send-mail" },
  { name: "image_seo", title: "Image alt / SEO audit", desc: "Scan site images, read them, bulk-fill and set alt text" },
];

/** Each tool module mapped to its group. Order matches the original registration order. */
const MODULES: [string, RegisterFn][] = [
  ["session", registerContextTools],
  ["content", registerCmsFileTools],
  ["web", registerPageTools],
  ["store", registerCollectionTools],
  ["content", registerArticleTools],
  ["content", registerCustomerTools],
  ["automation", registerAutomationTools],
  ["store", registerProductTools],
  ["store", registerCatalogWriteTools],
  ["store", registerOrderTools],
  ["web", registerSiteStyleTools],
  ["session", registerAppTools],
  ["reviews", registerReviewTools],
  ["appointment", registerAppointmentTools],
  ["site_config", registerSiteConfigTools],
  ["marketing", registerMarketingTools],
  ["i18n", registerMultilingualTools],
  ["apps_advanced", registerAppsExtraTools],
  ["store", registerPromotionTools],
  ["store", registerComboTools],
  ["web", registerGlobalSourceTools],
  ["web", registerGlobalSectionTools],
  ["web", registerGlobalSectionWriteTools],
  ["session", registerResultCacheTools],
  ["image_seo", registerImageTools],
  ["web", registerBuilderTools],
  ["web", registerBuilderExtraTools],
  ["web", registerPageDraftTools],
  ["site_config", registerSitePlanTools],
  ["session", registerApiGatewayTools],
  ["web", registerPageCodeTools],
  ["web", registerCloneTools],
];

interface ToolEntry {
  name: string;
  group: string;
  description: string;
  shape: Record<string, any>;
  handler: (args: any, extra?: any) => Promise<McpResult> | McpResult;
}

/** Every collected tool of a server, by name — members of a family included (tests, gateway). */
const ENTRIES = new WeakMap<object, Map<string, ToolEntry>>();
export function toolEntries(server: object): Map<string, ToolEntry> {
  return ENTRIES.get(server) ?? new Map();
}

/** Captures server.tool(...) calls into a registry instead of registering them. */
class ToolCollector {
  entries: ToolEntry[] = [];
  group = "";
  tool(name: string, description: string, shapeOrCb: any, cb?: any) {
    const handler = typeof shapeOrCb === "function" ? shapeOrCb : cb;
    const shape = typeof shapeOrCb === "function" ? {} : shapeOrCb || {};
    this.entries.push({ name, group: this.group, description, shape, handler });
  }
}

/** Resolve which groups load natively. Default = core groups.
 *  Spec forms (WEBCAKE_TOOLS or ?tools=): "all" | "core,marketing" | "+marketing,-store". */
export function resolveNativeGroups(spec?: string): Set<string> {
  const core = GROUPS.filter((g) => g.core).map((g) => g.name);
  const all = GROUPS.map((g) => g.name);
  if (!spec || !spec.trim()) return new Set(core);
  const tokens = spec.split(",").map((s) => s.trim()).filter(Boolean);
  const hasDelta = tokens.some((t) => t.startsWith("+") || t.startsWith("-"));
  const set = new Set<string>(hasDelta ? core : []);
  for (const t of tokens) {
    if (t === "all") all.forEach((x) => set.add(x));
    else if (t === "core") core.forEach((x) => set.add(x));
    else if (t.startsWith("+")) set.add(t.slice(1));
    else if (t.startsWith("-")) set.delete(t.slice(1));
    else set.add(t);
  }
  return set;
}

/** MCP tool annotations derived from the verb prefix, so clients can auto-allow read-only
 *  tools and warn on destructive ones. Unlisted verbs (update/upsert/set/publish…) keep the
 *  spec defaults (a non-read-only tool is assumed possibly destructive). */
const READ_ONLY = /^(list|get|search|read|query|find|count|semantic|check|validate|scan|fetch|new|ingest)_/;
const DESTRUCTIVE = /^(delete|remove|uninstall|empty|clear|block|unblock|refuse)_/;
const ADDITIVE = /^(create|add|upload|install|invite|duplicate|save)_/;
export function toolAnnotations(name: string): { readOnlyHint?: boolean; destructiveHint?: boolean } {
  if (READ_ONLY.test(name) || name === "api_find" || name === "api_get") return { readOnlyHint: true };
  if (DESTRUCTIVE.test(name)) return { readOnlyHint: false, destructiveHint: true };
  if (ADDITIVE.test(name)) return { readOnlyHint: false, destructiveHint: false };
  return { readOnlyHint: false, destructiveHint: true }; // spec default, declared explicitly
}

const errorResult = (text: string): McpResult => ({ content: [{ type: "text", text }], isError: true });

/** Store-management writes (products, categories, reviews, customers/contacts, automations, mail,
 *  bookings, courses) pause for the shop owner's OK in always_confirm mode: the first call returns
 *  what would run, the second with confirm:true runs it. Page/site building is not gated here. */
export const STORE_CONFIRM = new Set([
  "create_product", "update_product", "delete_product", "set_product_published",
  "create_product_category", "update_product_category", "delete_product_category",
  "create_or_update_review", "create_contact", "upsert_customer_tag", "assign_customer_tags",
  "create_automation", "update_automation", "delete_automation", "send_mail",
  "create_appointment_calendar", "update_appointment_calendar", "create_course",
]);
function gateStoreWrite(e: ToolEntry): void {
  const run = e.handler;
  e.shape = { ...e.shape, confirm: z.boolean().optional().describe("true = the user approved this store change; omitted = preview only") };
  e.handler = (args: any, extra?: any) => {
    const { confirm, ...rest } = args || {};
    if (confirm === true || getConfirmMode() === "auto_apply") return run(rest, extra);
    const text = JSON.stringify({
      confirm_required: true,
      tool: e.name,
      would_run_with: rest,
      next: `Nothing was changed. Show the user this store change in plain words, ask for their OK, then call ${e.name} again with the same arguments plus confirm:true.`,
    });
    return { content: [{ type: "text", text }] };
  };
}

/** A sample call in inputSchema.examples (JSON Schema keyword): where verifymcp.io's usage-examples
 *  check looks — an "Example:" line in the description scores as no example. */
const withExample = <T extends z.ZodObject<any>>(schema: T, example: Record<string, unknown>): T => schema.meta({ examples: [example] }) as T;

/** Build a compact capability index (group list with loaded/on-demand tags) to inject into the
 *  system prompt so the model always knows which domains exist and when to use search_tools. */
export function buildToolGroupIndex(spec?: string): string {
  const native = resolveNativeGroups(spec);
  const lines = GROUPS.map((g) => `- ${g.title} [${native.has(g.name) ? "loaded" : "on-demand"}] — ${g.desc}`);
  return `## Capability map (WebCake tool groups)
Every capability below exists. Groups marked [loaded] are available as direct tools right now.
Groups marked [on-demand] are NOT loaded to save context — to use one, call search_tools("english keywords")
then invoke_read_tool(name, arguments) for read-only tools (list_/get_/search_…) or invoke_tool for the rest. search first before saying a capability is missing;
if the user's request touches an [on-demand] area (or you're unsure), search_tools BEFORE concluding.
Tip: search_tools matches English tool names/descriptions — translate the user's intent into English keywords.

${lines.join("\n")}
Anything else the backend does (domains, redirects, shipping, UTM, brands/tags/ribbons, media library, PWA, affiliate, partner feeds, employees, email templates…) has no dedicated tool: api_find("keywords") → api_get / api_call.`;
}

/** Build the full registry, register native (core) tools, and add the search gateway.
 *  Returns counts for diagnostics. */
export function installTools(
  server: McpServer,
  api: WebcakeCmsApi,
  handle: Handle,
  opts: { allowLocalFiles?: boolean; tools?: string } = {},
): { total: number; native: number; groups: number } {
  const collector = new ToolCollector();
  for (const [group, register] of MODULES) {
    collector.group = group;
    register(collector as any, api, handle, { allowLocalFiles: opts.allowLocalFiles === true });
  }

  const registry = new Map<string, ToolEntry>();
  for (const e of collector.entries) {
    if (STORE_CONFIRM.has(e.name)) gateStoreWrite(e);
    registry.set(e.name, e);
  }

  const native = resolveNativeGroups(opts.tools ?? process.env.WEBCAKE_TOOLS);

  // Register native (core/enabled) tools directly on the MCP server. Tools of a family are
  // exposed once, as that family's actions (see families.ts).
  let nativeCount = 0;
  const folded = new Map<string, string>(); // member → family
  for (const [fam, [purpose, names]] of Object.entries(FAMILIES)) {
    const members = names.map((n) => registry.get(n)).filter((e): e is ToolEntry => !!e && native.has(e.group));
    if (members.length < 2) continue;
    members.forEach((m) => folded.set(m.name, fam));
    const t = familyTool(fam, purpose, members);
    const ann = members.map((m) => toolAnnotations(m.name));
    const annotations = ann.every((a) => a.readOnlyHint) ? { readOnlyHint: true } : ann.some((a) => a.destructiveHint) ? { readOnlyHint: false, destructiveHint: true } : { readOnlyHint: false, destructiveHint: false };
    server.registerTool(fam, { description: t.description, inputSchema: withExample(z.object(t.shape).strict(), t.example), annotations }, t.handler as any);
    nativeCount++;
  }
  ENTRIES.set(server, registry);
  for (const e of collector.entries) {
    if (native.has(e.group) && !folded.has(e.name)) {
      // .strict(): an argument the tool doesn't take is REFUSED with its name, not silently
      // dropped (a dropped page_id/site_id made a call act on the wrong page).
      server.registerTool(e.name, { description: e.description, inputSchema: withExample(z.object(e.shape).strict(), exampleArgs(e.shape)), annotations: toolAnnotations(e.name) }, e.handler as any);
      nativeCount++;
    }
  }

  // ── Search gateway (always available) ──
  const schemaCache = new Map<string, any>();
  const jsonSchema = (e: ToolEntry) => {
    if (!schemaCache.has(e.name)) {
      try {
        schemaCache.set(e.name, z.toJSONSchema(z.object(e.shape), { unrepresentable: "any" }));
      } catch {
        schemaCache.set(e.name, { type: "object" });
      }
    }
    return schemaCache.get(e.name);
  };

  server.registerTool(
    "list_tool_groups",
    { description: "Tool groups, their size, and whether native or via search_tools + invoke_tool.", inputSchema: withExample(z.object({}), {}), annotations: toolAnnotations("list_tool_groups") },
    () =>
      handle(async () =>
        GROUPS.map((g) => ({
          name: g.name,
          title: g.title,
          description: g.desc,
          native: native.has(g.name),
          tool_count: [...registry.values()].filter((e) => e.group === g.name).length,
        }))
      )
  );

  server.registerTool(
    "search_tools",
    {
      description: "Find tools by keyword in the FULL catalog, including non-native ones (marketing/CRM, translations, media, domains/SEO/shipping, affiliate…). Returns name, group, description, input schema; run with invoke_read_tool or invoke_tool.",
      inputSchema: withExample(z.object({
        query: z.string().describe("Keywords"),
        group: z.string().optional().describe("Group name (list_tool_groups)"),
        limit: z.number().optional().describe("Max results (default 8)"),
      }), { query: "affiliate payout", limit: 5 }),
      annotations: toolAnnotations("search_tools"),
    },
    ({ query, group, limit }) =>
      handle(async () => {
        const ql = query.toLowerCase();
        const terms = ql.split(/\s+/).filter(Boolean);
        const PREFIX_MIN = 4;
        const tokenize = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
        // Score one term against a field: full substring (base) or shared-prefix token match (recall
        // for morphological variants, e.g. "translate" ~ "translations", "ship" ~ "shipping").
        const termScore = (term: string, full: string, tokens: string[], base: number): number => {
          if (full.includes(term)) return base;
          if (term.length >= PREFIX_MIN) {
            for (const tok of tokens) {
              let i = 0;
              const m = Math.min(tok.length, term.length);
              while (i < m && tok[i] === term[i]) i++;
              if (i >= PREFIX_MIN) return Math.max(1, base - 1);
            }
          }
          return 0;
        };
        const groupMeta = new Map(GROUPS.map((g) => [g.name, g]));
        const scored = [...registry.values()]
          .filter((e) => !group || e.group === group)
          .map((e) => {
            const name = e.name.toLowerCase();
            const desc = (e.description || "").toLowerCase();
            const g = groupMeta.get(e.group);
            const gtext = `${g?.title || ""} ${g?.desc || ""}`.toLowerCase(); // group context boosts recall
            const nameTokens = tokenize(name);
            const descTokens = tokenize(desc);
            const gTokens = tokenize(gtext);
            let s = 0;
            if (name === ql) s += 10;
            for (const t of terms) {
              s += termScore(t, name, nameTokens, 3);
              s += termScore(t, desc, descTokens, 2);
              s += termScore(t, gtext, gTokens, 1);
            }
            return { e, s };
          })
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, limit && limit > 0 ? limit : 8);
        return scored.map(({ e }) => ({
          name: e.name,
          group: e.group,
          native: native.has(e.group),
          annotations: toolAnnotations(e.name),
          description: e.description,
          ...(folded.has(e.name) ? { call_as: `${folded.get(e.name)}({ action: "${e.name}", … })` } : {}),
          input_schema: jsonSchema(e),
        }));
      })
  );

  const runTool = async (name: string, args: Record<string, unknown> | undefined, readOnlyOnly: boolean) => {
    const e = registry.get(name);
    const route = retired[name];
    if (!e && route)
      return errorResult(`Error: "${name}" was folded into the API gateway — run ${route.startsWith("get:") ? "api_get" : "api_call"}({ id: "${route}", … }) (call sheet: api_find({ id: "${route}" })).`);
    if (!e) return errorResult(`Error: unknown tool "${name}". Use search_tools to find available tools.`);
    if (readOnlyOnly && !toolAnnotations(name).readOnlyHint) {
      return errorResult(`Error: "${name}" is not read-only — run it with invoke_tool.`);
    }
    const parsed = z.object(e.shape).strict().safeParse(args ?? {});
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
      return errorResult(`Error: invalid arguments for "${name}": ${issues}`);
    }
    return e.handler(parsed.data, {});
  };
  const gatewayArgs = {
    name: z.string().describe("Exact tool name (from search_tools)"),
    arguments: z.record(z.string(), z.any()).optional().describe("Arguments object matching the tool's input schema"),
  };

  // invoke_tool can run writes, so it is never read-only — and clients that gate non-read-only tools
  // behind a human approval (e.g. "ask before running") then stall EVERY on-demand read on a click.
  // invoke_read_tool runs only read-only tools, so it can carry readOnlyHint and be auto-allowed.
  server.registerTool(
    "invoke_read_tool",
    {
      description: "Run a read-only tool (readOnlyHint in search_tools) by exact name. Preferred for lookups; refuses tools that change data.",
      inputSchema: withExample(z.object(gatewayArgs), { name: "list_customers", arguments: { page: 1 } }),
      annotations: { readOnlyHint: true },
    },
    ({ name, arguments: args }) => runTool(name, args, true)
  );

  server.registerTool(
    "invoke_tool",
    {
      description: "Run any tool by exact name (find it with search_tools); arguments are validated. Read-only: prefer invoke_read_tool.",
      inputSchema: withExample(z.object(gatewayArgs), { name: "upsert_customer_tag", arguments: { name: "VIP" } }),
      annotations: toolAnnotations("invoke_tool"), // runs any tool, so never read-only
    },
    ({ name, arguments: args }) => runTool(name, args, false)
  );

  return { total: collector.entries.length, native: nativeCount, groups: GROUPS.length };
}
