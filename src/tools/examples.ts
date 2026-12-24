// Sample calls, by tool name — the calls of the two flows an agent gets wrong most: cloning a page
// and creating a site.
//
// Where they go (examplesOf in families.ts):
//   - inputSchema.examples in tools/list: a family shows the FIRST example of its first action; a
//     tool registered on its own (build_page, validate_page — no help:true) shows all of its own.
//     One short, real call per tool is all verifymcp.io's usage-examples check asks for, and its
//     footprint check counts every token there — so keep these few.
//   - ALL of them → a family's help:true and invalid-arguments error, and search_tools: these cost
//     nothing in tools/list.
// A tool not listed here gets a generated example (exampleArgs). An id can only come from another
// call, so it is written "<id from list_pages>": the value names the call that returns it. Writes
// are shown at dry_run:true — the preview comes first, dry_run:false only after the user's OK. The
// homepage has NO slug (the storefront finds it by a nil slug): slug "" + is_homepage:true.
// test/verifymcp.test.mjs parses every example against its tool's strict schema.

const PAGE = "<id from list_pages>";
const NODE = "<node from compose new_section>";
const IMAGE = "<cdn_url from search_images, or hosted url from upload_images>";
const SEO = { title: "{{name_page}} | {{name_site}}", description: "Single-origin coffee, roasted weekly in Da Lat." };

const text = (t: string, fontSize: string) => ({ type: "text", opts: { text: t, style: { fontSize } } });
const card = (title: string) => ({ type: "container", children: [{ type: "image", opts: { src: IMAGE } }, text(title, "18px")] });

export const EXAMPLES: Record<string, Record<string, unknown>[]> = {
  // ── Clone a page: clone_page → build_page(source_ref) → preview_page → review_clone → fix ──
  clone_page: [
    { url: "https://example.com/", rehost_images: true },
    { url: "https://example.com/pricing", skip_chrome: true, screenshots: false },
    { snapshot: "<result of the get_clone_script script, run in your browser on the source page>", rehost_images: true },
  ],
  review_clone: [
    { source_url: "https://example.com/", clone_url: "https://moc-coffee.webcake.me/" },
    {
      source_url: "https://example.com/",
      clone_url: "https://moc-coffee.webcake.me/",
      source: { "1440": "<script result at 1440px>", "768": "<script result at 768px>", "390": "<script result at 390px>" },
      clone: { "1440": "<script result at 1440px>", "768": "<script result at 768px>", "390": "<script result at 390px>" },
    },
  ],
  audit_page: [{ url: "https://moc-coffee.webcake.me/", max_issues: 15 }],
  ingest_url: [{ url: "https://example.com/" }],
  ingest_html: [{ html: '<section><h1>Summer sale</h1><a href="/collections">Shop now</a></section>' }],
  build_page: [
    { name: "Home", slug: "", source: "<source_ref from clone_page>", type: "main", is_homepage: true, seo: SEO, dry_run: true },
    { name: "About us", slug: "about", source: { sections: [NODE] }, seo: SEO, dry_run: true },
  ],
  validate_page: [{ source: "<source_ref from clone_page>", page_kind: "main" }, { source: { sections: [NODE] }, page_id: PAGE }],
  preview_page: [{ page_id: PAGE, widths: [1440, 390] }],
  search_page_elements: [{ page_id: PAGE, text: "Shop now" }, { page_id: PAGE, type: "button", limit: 20 }],
  update_page_element: [
    { page_id: PAGE, element_id: "<id from search_page_elements or a review_clone issue>", style: { fontSize: "32px" }, responsive: { bp4: { style: { fontSize: "24px" } } }, dry_run: true },
  ],

  // ── Create a site: create_site → data → sections → pages → global header/footer → publish_site ──
  create_site: [{ name: "Moc Coffee", slug: "moc-coffee" }],
  switch_site: [{ site_id: "<id from list_my_sites>" }],
  update_auth: [{ token: "<the builder's jwt cookie>", session_id: "<the builder's wsid cookie>" }],
  semantic_search_themes: [{ query: "minimal coffee shop", limit: 5 }],
  create_site_from_template: [{ name: "Moc Coffee", theme_id: "<id from list_template_themes>", slug: "moc-coffee" }],
  get_element: [{ type: "grid-product" }],
  list_section_templates: [{ term: "hero", limit: 10 }],
  new_element: [{ type: "button", opts: { text: "Shop now" } }, { type: "image", opts: { src: IMAGE } }],
  new_section: [
    { children: [text("Fresh roasted, delivered weekly", "40px"), text("Single-origin beans from Da Lat.", "18px"), { type: "button", opts: { text: "Shop now" } }] },
    {
      // two columns: copy on the left, picture on the right, stacked on tablet and mobile
      children: [{
        type: "container",
        layout: "row",
        colWidths: [{ unit: "fr", value: 1 }, { unit: "fr", value: 1 }],
        collapse: { bp3: 1, bp4: 1 },
        children: [
          { type: "container", children: [text("Fresh roasted, delivered weekly", "40px"), { type: "button", opts: { text: "Shop now" } }] },
          { type: "image", opts: { src: IMAGE } },
        ],
      }],
    },
    { children: [text("Best sellers", "32px"), { type: "grid-product" }] },
  ],
  new_row: [{ children: [card("Free shipping"), card("Roasted weekly"), card("Pay on delivery")], column_gap: 24, collapse: { bp3: 3, bp4: 1 } }],
  start_page_draft: [{ name: "Home", slug: "", type: "main", is_homepage: true, seo: SEO }],
  add_draft_section: [{ draft_id: "<draft_id from start_page_draft>", section: NODE }],
  commit_page_draft: [{ draft_id: "<draft_id from start_page_draft>", dry_run: true }],
  add_section: [
    { page_id: PAGE, section: NODE, dry_run: true },
    { page_id: PAGE, template: { id: "<id from list_section_templates>" }, dry_run: true },
  ],
  create_global_section: [
    { type: "header", name: "Header", section: NODE, dry_run: true },
    { type: "footer", name: "Footer", section: "<chrome.footer ref from clone_page>", dry_run: true },
  ],
  create_global_source: [{ component: "popup", source: "<node from compose new_element type popup>" }],
  search_images: [{ query: "coffee shop interior", orientation: "landscape", per_page: 6 }],
  upload_images: [{ urls: ["https://example.com/images/hero.jpg"] }],
  create_product_category: [{ name: "Coffee beans" }],
  create_product: [{ name: "Ethiopia Yirgacheffe 250g", price: 185000, stock: 50, images: [IMAGE], category_ids: ["<id from create_product_category>"] }],
  create_blog_category: [{ name: "Brewing guides" }],
  create_article: [{ name: "How to brew pour-over coffee", summary: "A five-minute recipe for a clean cup.", content: "<p>Heat the water to 93°C…</p>", category_ids: ["<id from create_blog_category>"] }],

  // ── API gateway ──
  api_find: [{ query: "custom domain" }],
  api_get: [{ id: "get:/api/v1/dashboard/site/:site_id/domains/all" }],
  api_call: [{ id: "post:/api/v1/dashboard/site/:site_id/products/product_brands/create_or_update", body: { name: "Acme" }, dry_run: true }],
};
