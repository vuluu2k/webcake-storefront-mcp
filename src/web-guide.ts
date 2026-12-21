/**
 * Marketing landing page for the WebCake Storefront MCP connector.
 *
 * Served at GET / when the client sends Accept: text/html or is a known bot UA.
 * Programmatic requests (healthcheck probes, MCP clients) still get JSON.
 *
 * Bilingual (vi/en): every string lives in META / T / FAQ dictionaries and
 * guideHtml(origin, lang) renders one language. http.ts picks the language from
 * ?lang= (falling back to vi); a toggle in the header links to the other language.
 *
 * Full SEO <head>: description, canonical, Open Graph, Twitter Card, JSON-LD for
 * SoftwareApplication + WebSite + FAQPage so links unfurl nicely and the page
 * can be indexed. The card is the committed src/og.png (rendered from ogImageSvg()), served at /og.png; /og.svg too.
 *
 * Inline CSS + JS, no fonts, trackers or external scripts, so it loads instantly.
 * The look (PAGE_CSS) is the same design system as webcake-landing-mcp's guide; the
 * feature grid and "What's new" come from guide-features.ts (same file in both repos).
 */

import { readFileSync } from "node:fs";
import { guideVideoHtml } from "./guide-video.js";
import { featuresHtml, howHtml, changelogHtml, FEATURES_CSS, type FeatureCell, type ChangelogEntry } from "./guide-features.js";

// The MCP endpoint is {ENDPOINT} = <origin>/mcp. It answers an unsigned request with
// 401 + WWW-Authenticate (OAuth), so a client given only the URL shows a Connect button
// and opens the WebCake sign-in itself: no token is ever copied by hand.
const INSTALL_CMD = "npx -y webcake-storefront-mcp install";
const CLAUDE_CODE_CMD = "claude mcp add --transport http webcake-storefront {ENDPOINT}";
const CURSOR_JSON = '{\n  "mcpServers": {\n    "webcake-storefront": { "url": "{ENDPOINT}" }\n  }\n}';
const VSCODE_JSON =
  '{\n  "servers": {\n    "webcake-storefront": { "type": "http", "url": "{ENDPOINT}" }\n  }\n}';
const GEMINI_CMD = "gemini mcp add --transport http webcake-storefront {ENDPOINT}";
const WINDSURF_JSON = '{\n  "mcpServers": {\n    "webcake-storefront": { "serverUrl": "{ENDPOINT}" }\n  }\n}';
const GITHUB_URL = "https://github.com/vuluu2k/webcake-storefront-mcp";
const NPM_URL = "https://www.npmjs.com/package/webcake-storefront-mcp";
const DOCS_URL = `${GITHUB_URL}#readme`;

// ── Brand icon SVG (self-contained, no import needed) ────────────────────────
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="url(#sg)"/>
  <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#108B67"/>
    <stop offset="100%" stop-color="#14a87c"/>
  </linearGradient></defs>
  <text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="17" fill="white">S</text>
  <circle cx="24" cy="9" r="4" fill="#FFD591"/>
</svg>`;

// ── i18n: Lang type + helpers ─────────────────────────────────────────────────
export type Lang = "vi" | "en";
export const LANGS: Lang[] = ["vi", "en"];
export function normalizeLang(input: string | undefined | null): Lang {
  return input === "en" ? "en" : "vi";
}

// ── Inline icon set (Lucide-style, MIT, stroke icons) ────────────────────────
const ICONS: Record<string, string> = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  brain:
    '<path d="M12 5a3 3 0 1 0-5.997.142 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.142 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/>',
  wand: '<path d="m9.5 14.5 5-5"/><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8 19 13"/><path d="M17.8 6.2 19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2 11 5"/>',
  check2:
    '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
  shield:
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  ticket:
    '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 11v2"/><path d="M13 17v2"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  newspaper:
    '<path d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  github:
    '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  rocket:
    '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  package:
    '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  clock:
    '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  server:
    '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>',
  window:
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20"/><path d="M6 6.5h.01"/><path d="M9 6.5h.01"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2v1"/>',
  terminal:
    '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  flame:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  layers:
    '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
};

function icon(name: string): string {
  return `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
}

// ── i18n: per-language SEO metadata ──────────────────────────────────────────
const META: Record<
  Lang,
  { title: string; desc: string; keywords: string; locale: string }
> = {
  vi: {
    title: "WebCake Storefront — Tạo website bán hàng chỉ bằng cách trò chuyện",
    desc: "Bạn nói ý tưởng, trợ lý AI dựng cả cửa hàng — tạo sản phẩm, danh mục, trang bán hàng và bài viết có ảnh — rồi xuất bản. Không cần kéo-thả hay biết lập trình. Kết nối Claude, Cursor, Windsurf với cửa hàng WebCake/StoreCake của bạn.",
    keywords:
      "WebCake, StoreCake, storefront, AI, Claude, Cursor, Windsurf, tạo trang bán hàng, website bán hàng, no-code, bán hàng online, tạo trang bằng AI",
    locale: "vi_VN",
  },
  en: {
    title: "WebCake Storefront — Build your online store just by chatting",
    desc: "Tell your AI assistant your idea and it builds an entire store — creating products, categories, shop pages and blog posts with images — then publishes. No dragging blocks, no coding. Works with Claude, Cursor, Windsurf and more.",
    keywords:
      "WebCake, StoreCake, storefront, AI, Claude, Cursor, Windsurf, AI page builder, no-code, e-commerce, online store builder",
    locale: "en_US",
  },
};

// ── i18n: FAQ (also powers FAQPage JSON-LD) ──────────────────────────────────
const FAQ: Record<Lang, Array<{ q: string; a: string }>> = {
  vi: [
    {
      q: "Tôi không biết code có dùng được không?",
      a: "Hoàn toàn được. Bạn chỉ cần nói chuyện với trợ lý AI bằng tiếng Việt thông thường — ví dụ \"Tạo cho tôi trang sản phẩm cho serum dưỡng da, có gallery ảnh và nút mua hàng\". Mọi phần kỹ thuật đều do trợ lý lo.",
    },
    {
      q: "Có mất phí không?",
      a: "Công cụ kết nối này hoàn toàn miễn phí và mã nguồn mở (MIT). Bạn chỉ cần tài khoản WebCake/StoreCake để lưu và xuất bản trang của mình.",
    },
    {
      q: "Trang có sửa lại được không?",
      a: "Có, dễ dàng. Bạn chỉ cần nói \"đổi màu nút sang tím\" hay \"thêm phần đánh giá khách hàng\" — trợ lý sửa đúng chỗ bạn muốn mà không làm hỏng phần còn lại của trang.",
    },
    {
      q: "Dữ liệu của tôi có an toàn không?",
      a: "An toàn. Bạn đăng nhập trên trang của chính WebCake, nên trợ lý AI không bao giờ thấy mật khẩu của bạn, và bạn không phải copy mã bí mật nào. Mọi thay đổi đều được xem trước, bạn xác nhận mới lưu thật.",
    },
    {
      q: "Cần cài gì không?",
      a: "Không. Trên claude.ai hay app Claude, bạn chỉ thêm đường link kết nối, bấm nút Kết nối rồi đăng nhập WebCake. Cursor, VS Code và Claude Code cũng chỉ cần đường link đó. Cài trên máy bằng một lệnh chỉ là cách nâng cao, không bắt buộc.",
    },
  ],
  en: [
    {
      q: "Do I need to know how to code?",
      a: "Not at all. Just describe what you want in plain words — for example \"Create a product page for my skincare serum with a photo gallery and a buy button\". The AI assistant handles everything technical.",
    },
    {
      q: "Is it free?",
      a: "Yes. This connector is completely free and open-source (MIT). You only need a WebCake/StoreCake account to save and publish your pages.",
    },
    {
      q: "Can I edit a page after it's created?",
      a: "Absolutely. Just say \"change the button colour to purple\" or \"add a customer reviews section\" — the assistant edits exactly what you asked for without touching the rest of the page.",
    },
    {
      q: "Is my data safe?",
      a: "Yes. You sign in on WebCake’s own page, so the AI assistant never sees your password, and there is no secret code to copy. Every change is previewed first; nothing is saved until you confirm.",
    },
    {
      q: "Do I need to install anything?",
      a: "No. In claude.ai or the Claude app you add the connection link, press Connect and sign in to WebCake. Cursor, VS Code and Claude Code need only that same link. Installing on your computer with one command is an optional advanced route.",
    },
  ],
};

// One step = [the one action, what you see when it worked].
type Step = [string, string];

// ── i18n: UI strings ──────────────────────────────────────────────────────────
type Strings = {
  heroH1: string;
  heroSub: string;
  ctaStart: string;
  ctaFeat: string;
  connectH2: string;
  connectSub: string;
  pick: string;
  apps: Array<{ id: string; tab: string; h: string; sub: string; note?: string; steps: Step[]; foot?: string }>;
  see: string;
  copyUrl: string;
  copied: string;
  troubleH: string;
  trouble: string[];
  skip: string;
  methodPick: string;
  methods: [string, string];
  npxH: string;
  npxSub: string;
  npxSteps: Step[];
  featEyebrow: string;
  featH2: string;
  feat: FeatureCell[];
  featMore: string;
  featCta: string;
  faqH2: string;
  footGuide: string;
  howH2: string;
  howAria: string;
  howNodes: { t: string; s: string; icon: string }[];
  howSteps: { t: string; d: string }[];
  switchLabel: string;
};

const T: Record<Lang, Strings> = {
  vi: {
    heroH1: "Dựng cửa hàng online <em>chỉ bằng lời nói</em>",
    heroSub: "Nói điều bạn muốn, AI tạo sản phẩm, trang bán hàng và đăng lên giúp bạn.",
    ctaStart: "Cài ngay",
    ctaFeat: "Xem tính năng",
    connectH2: "Kết nối trợ lý AI với cửa hàng của bạn",
    connectSub:
      "Thêm một đường link vào app AI, bấm nút Kết nối rồi đăng nhập WebCake. Không phải cài gì, không phải copy mã bí mật nào.",
    pick: "Bạn dùng app nào?",
    apps: [
      {
        id: "claude",
        tab: "Claude (web, máy tính)",
        h: "Claude trên web (claude.ai) hoặc app Claude trên máy tính",
        sub: "Cách dễ nhất. Làm giống nhau trên trình duyệt và trên app Claude cho máy tính.",
        steps: [
          ["<b>Copy đường link kết nối</b>:{URLBOX}", "nút đổi thành “Đã copy”."],
          ["<b>Mở claude.ai</b> (hoặc app Claude), bấm <b>Plugins</b> ở thanh bên trái.", "trang Plugins."],
          ["<b>Bấm Add</b> (góc trên bên phải) rồi chọn <b>Add custom connector</b>.", "một ô hỏi đường link."],
          ["<b>Dán đường link</b> vào ô <b>Server URL</b> rồi bấm <b>Continue</b>.", "ô Name và mục Sign-in method."],
          ['<b>Ở ô Name, đặt tên</b>, ví dụ <code class="inl">WebCake Storefront</code>. Mục Sign-in method tự để OAuth, không cần đổi. Bấm <b>Add</b>.', "trang WebCake tự mở ra."],
          ["<b>Bấm “Kết nối”</b> trên trang WebCake. Chưa đăng nhập WebCake thì đăng nhập trước.", "thông báo “Connected to …” và WebCake có trong <i>Plugins → Your plugins</i>. Xong! Hãy thử nói “Tạo cho tôi trang sản phẩm…”."],
        ],
      },
      {
        id: "chatgpt",
        tab: "ChatGPT",
        h: "ChatGPT (trên web, chatgpt.com)",
        sub: "Làm trên trình duyệt ở chatgpt.com. App ChatGPT trên điện thoại chưa thêm được kết nối này.",
        steps: [
          ["<b>Copy đường link kết nối</b>:{URLBOX}", "nút đổi thành “Đã copy”."],
          ['<b>Mở <a href="https://chatgpt.com/plugins">chatgpt.com/plugins</a></b> (Plugin), bấm <b>Thêm</b> rồi chọn <b>Thêm server MCP tùy chỉnh</b>.', "các ô Tên, Kết nối và Xác thực."],
          ['<b>Điền Tên</b> <code class="inl">WebCake Storefront</code>, <b>dán đường link</b> vào ô Kết nối, chọn Xác thực <b>OAuth</b>.', "đủ tên, đường link và OAuth."],
          ["<b>Tích “Tôi hiểu và muốn tiếp tục”</b> rồi bấm <b>Tạo dưới dạng plugin</b>.", "nút “Tiếp tục đến WebCake …”."],
          ["<b>Bấm “Tiếp tục đến WebCake …”</b>, rồi trên trang WebCake <b>bấm “Kết nối”</b> (chưa đăng nhập thì đăng nhập trước).", "WebCake Storefront có trong danh sách plugin, mục “Cá nhân”."],
        ],
        foot: "Bản ChatGPT cũ hơn để mục này ở <i>Settings → Apps &amp; Connectors → Advanced</i> (bật Developer mode).",
      },
      {
        id: "gemini",
        tab: "Gemini",
        h: "Gemini (gemini.google.com)",
        sub: "Làm trên trình duyệt ở gemini.google.com.",
        note: "Google hiện chỉ mở mục này cho một số tài khoản cá nhân ở một số nước. Không thấy nút “+ Custom” thì hãy dùng Claude hoặc ChatGPT.",
        steps: [
          ["<b>Copy đường link kết nối</b>:{URLBOX}", "nút đổi thành “Đã copy”."],
          ["<b>Mở Gemini</b>, vào <b>Trình kết nối (Connectors)</b> rồi bấm <b>“+ Custom”</b>.", "một ô để dán đường link."],
          ["<b>Dán đường link</b>, bấm <b>Next</b>, rồi tích đồng ý thông báo của Google.", "nút Connect hiện ra."],
          ["<b>Bấm “Kết nối” (Connect)</b> trong Gemini, rồi trên trang WebCake <b>bấm “Kết nối”</b> (chưa đăng nhập thì đăng nhập trước).", "WebCake Storefront có trong danh sách trình kết nối."],
        ],
        foot: "Dùng Gemini CLI? Chạy lệnh này rồi gõ <code class=\"inl\">/mcp auth webcake-storefront</code>:{GEMINI_CMD}",
      },
      {
        id: "code",
        tab: "Claude Code",
        h: "Claude Code (trong Terminal)",
        sub: "Một lệnh để thêm, rồi đăng nhập ngay trong Claude Code.",
        steps: [
          ["<b>Mở Terminal</b>, dán lệnh này rồi nhấn Enter:{CC_CMD}", "Claude Code báo đã thêm webcake-storefront."],
          ['<b>Mở Claude Code</b>, gõ <code class="inl">/mcp</code> rồi nhấn Enter.', "danh sách kết nối; webcake-storefront đang chờ đăng nhập."],
          ["<b>Chọn webcake-storefront</b>, rồi chọn <b>Authenticate</b>.", "trình duyệt mở trang đăng nhập WebCake."],
          ["<b>Bấm “Kết nối”</b> trên trang WebCake (chưa đăng nhập thì đăng nhập trước).", "quay lại Claude Code, webcake-storefront ghi là connected (đã kết nối)."],
        ],
      },
      {
        id: "editor",
        tab: "Cursor · VS Code",
        h: "Cursor hoặc VS Code",
        sub: "Dán một đoạn ngắn chỉ có đường link, rồi bấm đăng nhập.",
        steps: [
          ['<b>Mở file kết nối của app</b>. Cursor: <code class="inl">~/.cursor/mcp.json</code> (dùng cho mọi dự án). VS Code: <code class="inl">.vscode/mcp.json</code> trong thư mục dự án.', "file mở ra (chưa có thì tạo file mới với đúng tên đó)."],
          ["<b>Dán đoạn của app bạn rồi lưu file.</b> Cursor:{CURSOR_JSON}VS Code:{VSCODE_JSON}", "webcake-storefront có trong danh sách MCP của app. File đã có kết nối khác thì chỉ thêm dòng webcake-storefront vào trong."],
          ["<b>Bấm nút đăng nhập</b> cạnh webcake-storefront: trong Cursor ở <i>Settings → MCP</i>; VS Code tự hỏi ở lần dùng đầu, bấm đồng ý.", "trang đăng nhập WebCake mở ra."],
          ["<b>Bấm “Kết nối”</b> trên trang WebCake (chưa đăng nhập thì đăng nhập trước).", "webcake-storefront ghi là đã kết nối và có danh sách công cụ."],
        ],
      },
      {
        id: "other",
        tab: "App khác",
        h: "Windsurf và các app AI khác",
        sub: "App nào thêm được kết nối bằng đường link đều làm theo cách này.",
        steps: [
          ["<b>Tìm chỗ thêm kết nối</b> trong app, thường ở <i>Settings</i>, mục <i>MCP</i> hoặc <i>Connectors</i>. Chọn loại kết nối bằng đường link (HTTP).", "một ô để dán đường link."],
          ['<b>Dán đường link kết nối</b>:{URLBOX}Windsurf thì dán đoạn này vào file <code class="inl">~/.codeium/windsurf/mcp_config.json</code>:{WINDSURF_JSON}', "webcake-storefront có trong danh sách kết nối."],
          ["<b>Bấm nút Kết nối hoặc Đăng nhập</b> app hiện ra, rồi trên trang WebCake <b>bấm “Kết nối”</b>.", "app báo webcake-storefront đã kết nối."],
        ],
      },
    ],
    see: "Bạn sẽ thấy:",
    copyUrl: "Copy đường link",
    copied: "Đã copy",
    troubleH: "Không thấy nút Kết nối?",
    trouble: [
      "Tải lại trang hoặc tắt hẳn app rồi mở lại.",
      "Xoá kết nối WebCake Storefront rồi thêm lại từ đầu.",
      "Đăng nhập <b>webcake.io</b> trên trình duyệt trước, rồi bấm Kết nối lần nữa.",
      'Xem lại đường link: phải đúng <code class="inl">{ENDPOINT}</code>, kết thúc bằng <b>/mcp</b>, không thừa dấu cách.',
      "Dùng Claude của công ty (gói Team hoặc Enterprise)? Nhờ người quản trị thêm trình kết nối trước.",
      "App vẫn không có nút đăng nhập? Chọn “Cài bằng lệnh npx” ở trên.",
    ],
    skip: "Bỏ qua, đến nội dung chính",
    methodPick: "Chọn cách kết nối",
    methods: ["Kết nối bằng đường link (dễ nhất)", "Cài bằng lệnh npx (máy có Node.js)"],
    npxH: "Cài bằng lệnh npx",
    npxSub: "Một lệnh cài vào mọi app AI có trên máy tính (Claude, Cursor, VS Code, Windsurf…). Không phải gõ hay dán mã nào.",
    npxSteps: [
      ["<b>Cài Node.js 18+</b> (miễn phí, tải ở nodejs.org) nếu máy chưa có.", 'lệnh <code class="inl">node -v</code> chạy được trong Terminal.'],
      ["<b>Mở Terminal</b> (Windows: PowerShell), dán lệnh này rồi nhấn Enter:{INSTALL_CMD}", "trình duyệt tự mở trang kết nối WebCake."],
      ["<b>Bấm “Kết nối”</b> trên trang WebCake (chưa đăng nhập thì đăng nhập trước).", "Terminal ghi “✓ … configured” cho từng app có trên máy, rồi “✓ Done.”."],
      ["<b>Tắt hẳn app AI rồi mở lại.</b>", "webcake-storefront có trong danh sách công cụ. Hãy thử nói “Tạo cho tôi trang sản phẩm…”."],
    ],
    featEyebrow: "Webcake Storefront MCP",
    featH2: "Các tính năng hữu ích",
    feat: [
      { t: "Thiết kế website", art: "design", lines: ["Chọn theme hoặc dựng theo brief", "→ Tạo / sửa trang và responsive", "→ Preview, audit giao diện"], tools: "theme · clone · page · compose · global_section" },
      { t: "Quản lý cửa hàng", art: "store", lines: ["Sản phẩm, danh mục, biến thể", "→ Đơn hàng, khách hàng", "→ Khuyến mãi, combo"], tools: "product · product_category · order · promotion" },
      { t: "Marketing", art: "marketing", lines: ["Blog, SEO, nội dung đa ngôn ngữ", "→ Email, automation, CRM", "→ Tra cứu cấu hình chiến dịch"], tools: "blog · page · search_tools" },
      { t: "Phát triển tính năng", art: "dev", lines: ["CMS và collection dữ liệu", "→ HTTP function, code", "→ Cấu hình app, booking, review"], tools: "collection · cms_function · app · site_code" },
    ],
    featMore: "Và còn nhiều tính năng khác bạn có thể khám phá thêm.",
    featCta: "Cài ngay",
    faqH2: "Câu hỏi thường gặp",
    footGuide: "Tài liệu",
    howH2: "Cách hoạt động",
    howAria: "Luồng từ bạn đến cửa hàng của bạn",
    howNodes: [
      { t: "Bạn", s: "nói điều bạn muốn", icon: "you" },
      { t: "Trợ lý AI", s: "Claude · Cursor · Windsurf…", icon: "ai" },
      { t: "WebCake MCP", s: "lưu và kiểm tra giúp bạn", icon: "plug" },
      { t: "Cửa hàng của bạn", s: "trang thật, đang chạy", icon: "store" },
    ],
    howSteps: [
      { t: "Bạn nói điều mình muốn", d: "Nhắn như nhắn đồng nghiệp: “Tạo trang sản phẩm áo thun có nút mua ngay.”" },
      { t: "AI tìm đúng công cụ qua MCP", d: "MCP cho AI biết WebCake làm được gì và phải yêu cầu thế nào." },
      { t: "WebCake làm bằng tài khoản của bạn", d: "Bạn chỉ bấm Kết nối một lần. AI không biết mật khẩu của bạn." },
      { t: "Trang được dựng từng phần", d: "Sản phẩm, nội dung, nút mua lần lượt được lưu. Đây là trang thật, bạn vẫn sửa được." },
      { t: "AI gửi link cho bạn xem", d: "Chưa ưng chỗ nào thì nói tiếp, AI sửa đúng chỗ đó." },
    ],
    switchLabel: "English",
  },
  en: {
    heroH1: "Build your online store <em>just by talking</em>",
    heroSub: "Say what you want. AI creates the products and shop pages, then publishes them for you.",
    ctaStart: "Install now",
    ctaFeat: "See features",
    connectH2: "Connect your AI assistant to your store",
    connectSub:
      "Add one link to your AI app, press Connect and sign in to WebCake. Nothing to install, no secret code to copy.",
    pick: "Which app do you use?",
    apps: [
      {
        id: "claude",
        tab: "Claude (web, desktop)",
        h: "Claude on the web (claude.ai) or the Claude desktop app",
        sub: "The easiest way. It works the same in the browser and in the Claude desktop app.",
        steps: [
          ["<b>Copy the connection link</b>:{URLBOX}", "the button changes to “Copied”."],
          ["<b>Open claude.ai</b> (or the Claude app) and click <b>Plugins</b> in the left sidebar.", "the Plugins page."],
          ["<b>Click Add</b> (top right) and choose <b>Add custom connector</b>.", "a box asking for the link."],
          ["<b>Paste the link</b> into <b>Server URL</b> and click <b>Continue</b>.", "a Name box and the Sign-in method."],
          ['<b>Type a Name</b>, for example <code class="inl">WebCake Storefront</code>. Sign-in method is already OAuth; leave it. Click <b>Add</b>.', "the WebCake page opens by itself."],
          ["<b>Click “Connect”</b> on the WebCake page. Sign in to WebCake first if asked.", "a “Connected to …” message, and WebCake in <i>Plugins → Your plugins</i>. Done! Try saying “Create a product page for…”."],
        ],
      },
      {
        id: "chatgpt",
        tab: "ChatGPT",
        h: "ChatGPT (on the web, chatgpt.com)",
        sub: "Do this in the browser at chatgpt.com. The ChatGPT phone app can’t add this connection yet.",
        steps: [
          ["<b>Copy the connection link</b>:{URLBOX}", "the button changes to “Copied”."],
          ['<b>Open <a href="https://chatgpt.com/plugins">chatgpt.com/plugins</a></b> (Plugins), click <b>Add</b> and choose <b>Add custom MCP server</b>.', "Name, Connection and Authentication fields."],
          ['<b>Type the Name</b> <code class="inl">WebCake Storefront</code>, <b>paste the link</b> into Connection, pick Authentication <b>OAuth</b>.', "the name, the link and OAuth filled in."],
          ["<b>Tick “I understand and want to continue”</b>, then click <b>Create as plugin</b>.", "a “Continue to WebCake …” button."],
          ["<b>Click “Continue to WebCake …”</b>, then on the WebCake page <b>click “Connect”</b> (sign in first if asked).", "WebCake Storefront in your plugin list, under “Personal”."],
        ],
        foot: "Older ChatGPT versions keep this under <i>Settings → Apps &amp; Connectors → Advanced</i> (turn on Developer mode).",
      },
      {
        id: "gemini",
        tab: "Gemini",
        h: "Gemini (gemini.google.com)",
        sub: "Do this in the browser at gemini.google.com.",
        note: "Google currently opens this only to some personal accounts in some countries. No “+ Custom” button? Use Claude or ChatGPT instead.",
        steps: [
          ["<b>Copy the connection link</b>:{URLBOX}", "the button changes to “Copied”."],
          ["<b>Open Gemini</b>, go to <b>Connectors</b> and click <b>“+ Custom”</b>.", "a box to paste a link."],
          ["<b>Paste the link</b>, click <b>Next</b>, then tick to accept Google’s notice.", "the Connect button."],
          ["<b>Click “Connect”</b> in Gemini, then on the WebCake page <b>click “Connect”</b> (sign in first if asked).", "WebCake Storefront in your list of connectors."],
        ],
        foot: "Using Gemini CLI? Run this, then type <code class=\"inl\">/mcp auth webcake-storefront</code>:{GEMINI_CMD}",
      },
      {
        id: "code",
        tab: "Claude Code",
        h: "Claude Code (in the terminal)",
        sub: "One command to add it, then sign in right inside Claude Code.",
        steps: [
          ["<b>Open Terminal</b>, paste this command and press Enter:{CC_CMD}", "Claude Code says it added webcake-storefront."],
          ['<b>Start Claude Code</b>, type <code class="inl">/mcp</code> and press Enter.', "your list of servers; webcake-storefront is waiting for sign-in."],
          ["<b>Choose webcake-storefront</b>, then choose <b>Authenticate</b>.", "your browser opens the WebCake sign-in page."],
          ["<b>Click “Connect”</b> on the WebCake page (sign in first if asked).", "back in Claude Code, webcake-storefront shows as connected."],
        ],
      },
      {
        id: "editor",
        tab: "Cursor · VS Code",
        h: "Cursor or VS Code",
        sub: "Paste a short snippet that holds only the link, then sign in.",
        steps: [
          ['<b>Open the app’s connection file</b>. Cursor: <code class="inl">~/.cursor/mcp.json</code> (for every project). VS Code: <code class="inl">.vscode/mcp.json</code> in your project folder.', "the file opens (create it with that exact name if it doesn’t exist)."],
          ["<b>Paste the snippet for your app and save.</b> Cursor:{CURSOR_JSON}VS Code:{VSCODE_JSON}", "webcake-storefront in the app’s MCP list. If the file already has other servers, add just the webcake-storefront line inside."],
          ["<b>Click the sign-in button</b> next to webcake-storefront: in Cursor under <i>Settings → MCP</i>; VS Code asks on first use, say yes.", "the WebCake sign-in page opens."],
          ["<b>Click “Connect”</b> on the WebCake page (sign in first if asked).", "webcake-storefront shows as connected, with its list of tools."],
        ],
      },
      {
        id: "other",
        tab: "Other apps",
        h: "Windsurf and other AI apps",
        sub: "Any app that can add a connection by link works this way.",
        steps: [
          ["<b>Find where the app adds connections</b>, usually <i>Settings</i>, under <i>MCP</i> or <i>Connectors</i>. Pick a link (HTTP) connection.", "a box to paste a link."],
          ['<b>Paste the connection link</b>:{URLBOX}For Windsurf, paste this into <code class="inl">~/.codeium/windsurf/mcp_config.json</code>:{WINDSURF_JSON}', "webcake-storefront in the list of connections."],
          ["<b>Click the Connect or Sign in button</b> the app shows, then on the WebCake page <b>click “Connect”</b>.", "the app shows webcake-storefront as connected."],
        ],
      },
    ],
    see: "You’ll see:",
    copyUrl: "Copy link",
    copied: "Copied",
    troubleH: "No Connect button?",
    trouble: [
      "Reload the page, or quit the app completely and open it again.",
      "Remove the WebCake Storefront connection and add it again.",
      "Sign in to <b>webcake.io</b> in your browser first, then press Connect again.",
      'Check the link: it must be exactly <code class="inl">{ENDPOINT}</code>, ending in <b>/mcp</b>, with no extra spaces.',
      "Using Claude through your company (Team or Enterprise plan)? Ask your admin to add the connector first.",
      "Still no sign-in button in your app? Choose “Install with npx” above.",
    ],
    skip: "Skip to main content",
    methodPick: "Choose how to connect",
    methods: ["Connect with a link (easiest)", "Install with npx (computer with Node.js)"],
    npxH: "Install with npx",
    npxSub: "One command sets it up in every AI app on your computer (Claude, Cursor, VS Code, Windsurf…). Nothing to type or paste.",
    npxSteps: [
      ["<b>Install Node.js 18+</b> (free, from nodejs.org) if you don’t have it yet.", '<code class="inl">node -v</code> works in Terminal.'],
      ["<b>Open Terminal</b> (Windows: PowerShell), paste this command and press Enter:{INSTALL_CMD}", "your browser opens the WebCake connect page."],
      ["<b>Click “Connect”</b> on the WebCake page (sign in first if asked).", "Terminal prints “✓ … configured” for each app on your computer, then “✓ Done.”."],
      ["<b>Quit your AI app completely and open it again.</b>", "webcake-storefront in the tools list. Try saying “Create a product page for…”."],
    ],
    featEyebrow: "Webcake Storefront MCP",
    featH2: "Useful features",
    feat: [
      { t: "Website design", art: "design", lines: ["Pick a theme or build from a brief", "→ Create / edit pages, responsive", "→ Preview, audit the design"], tools: "theme · clone · page · compose · global_section" },
      { t: "Store management", art: "store", lines: ["Products, categories, variants", "→ Orders, customers", "→ Promotions, bundles"], tools: "product · product_category · order · promotion" },
      { t: "Marketing", art: "marketing", lines: ["Blog, SEO, multilingual content", "→ Email, automation, CRM", "→ Look up campaign settings"], tools: "blog · page · search_tools" },
      { t: "Building features", art: "dev", lines: ["CMS and data collections", "→ HTTP functions, code", "→ App settings, booking, reviews"], tools: "collection · cms_function · app · site_code" },
    ],
    featMore: "And many more features to explore.",
    featCta: "Install now",
    faqH2: "Frequently asked questions",
    footGuide: "Docs",
    howH2: "How it works",
    howAria: "The flow from you to your store",
    howNodes: [
      { t: "You", s: "say what you want", icon: "you" },
      { t: "AI assistant", s: "Claude · Cursor · Windsurf…", icon: "ai" },
      { t: "WebCake MCP", s: "saves and checks it for you", icon: "plug" },
      { t: "Your store", s: "a real, live page", icon: "store" },
    ],
    howSteps: [
      { t: "You say what you want", d: "Type like messaging a colleague: “Build a T-shirt product page with a buy button.”" },
      { t: "The AI finds the right tool through MCP", d: "MCP tells the AI what WebCake can do and how to ask for it." },
      { t: "WebCake works on your account", d: "You click Connect once. The AI never sees your password." },
      { t: "The page goes up section by section", d: "Products, content and the buy button are saved one by one. It is a real page you can keep editing." },
      { t: "The AI sends you the link", d: "Not quite right? Say so and it changes just that part." },
    ],
    switchLabel: "Tiếng Việt",
  },
};

// The "What's new" timeline is loaded from changelog.json, which the build
// generates from CHANGELOG.md + CHANGELOG.vi.md (scripts/gen-changelog.mjs) and
// copy-assets mirrors next to this module in dist/. Falls back to an empty list
// (section hidden) if absent.
const CHANGELOG: ChangelogEntry[] = loadChangelog();
function loadChangelog(): ChangelogEntry[] {
  try {
    const raw = readFileSync(new URL("./changelog.json", import.meta.url), "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/* One self-contained stylesheet for the guide page. Same design system as webcake-landing-mcp
   (the two products are siblings). Brand = the Webcake logo: green gradient #3FBB57 -> #108B67,
   peach #FFD591 sparingly. --g7 is the text-safe green (>= 4.5:1 on the card); the bright
   gradient is decoration and button fill only. Dark applies via OS preference or [data-theme="dark"]. */
const PAGE_CSS = `
  :root{--g:#3FBB57;--g2:#108B67;--peach:#FFD591;
    --g7:#0B7A57;--ink:#0e1f18;--mut:#46594f;--page:#f3f9f5;--card:#ffffff;--line:#d8e6de;--tint:#e6f4ec;
    --btn:linear-gradient(135deg,#14864c,#0b7a57);--btn-a:#0b7a57;--on-g:#ffffff;--focus:#0b5a41;--code:#0c1612;
    --hero:linear-gradient(135deg,#0f7f5b 0%,#0b6b52 55%,#095a47 100%);--hero-ink:#ffffff;--hero-mut:rgba(255,255,255,.84);
    --drop:0 1px 2px rgba(8,40,28,.06),0 10px 28px -16px rgba(8,70,48,.28)}
  @media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--g7:#6bdda2;--ink:#e6f0eb;--mut:#a9bbb2;--page:#09100d;--card:#111a16;--line:#21332b;--tint:#12261d;
    --btn:linear-gradient(135deg,#55d070,#33b27c);--btn-a:#3fbb57;--on-g:#03200f;--focus:#fff;--code:#060d0a;
    --hero:linear-gradient(135deg,#0d3a2c 0%,#0a2c22 55%,#081f18 100%);--drop:0 1px 2px rgba(0,0,0,.4),0 10px 28px -16px rgba(0,0,0,.7)}}
  :root[data-theme="dark"]{--g7:#6bdda2;--ink:#e6f0eb;--mut:#a9bbb2;--page:#09100d;--card:#111a16;--line:#21332b;--tint:#12261d;
    --btn:linear-gradient(135deg,#55d070,#33b27c);--btn-a:#3fbb57;--on-g:#03200f;--focus:#fff;--code:#060d0a;
    --hero:linear-gradient(135deg,#0d3a2c 0%,#0a2c22 55%,#081f18 100%);--drop:0 1px 2px rgba(0,0,0,.4),0 10px 28px -16px rgba(0,0,0,.7)}
  *{box-sizing:border-box}
  html{font-size:16px;scroll-behavior:auto}
  html.smooth{scroll-behavior:smooth}
  body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;font-size:1rem;line-height:1.6;color:var(--ink);background:var(--page);overflow-x:hidden}
  a{color:inherit}
  p,li{max-width:70ch}
  .wrap{max-width:1000px;margin:0 auto;padding:0 20px 56px}
  .i{width:1.1em;height:1.1em;flex:0 0 auto;vertical-align:-.15em}
  html :is(a,button,summary,input,[tabindex]):focus-visible{outline:3px solid var(--focus);outline-offset:3px;border-radius:8px}
  main:focus{outline:none}
  .skip{position:absolute;left:12px;top:-200px;z-index:300;padding:12px 18px;border-radius:10px;background:#fff;color:#0b5a41;font-weight:700;text-decoration:none}
  .skip:focus{top:12px}
  .sr-only{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}

  /* ── Hero: deep brand green, soft blobs, dot grid, chat -> store illustration ── */
  .hero{position:relative;overflow:hidden;background:var(--hero);color:var(--hero-ink);isolation:isolate}
  .hero::before{content:"";position:absolute;inset:0;z-index:-1;
    background:radial-gradient(520px 340px at 88% 8%,rgba(63,187,87,.55),transparent 70%),radial-gradient(460px 320px at 4% 110%,rgba(255,213,145,.22),transparent 70%),radial-gradient(380px 260px at 50% -10%,rgba(63,187,87,.25),transparent 70%)}
  .hero::after{content:"";position:absolute;inset:0;z-index:-1;opacity:.5;
    background-image:radial-gradient(rgba(255,255,255,.28) 1px,transparent 1.4px);background-size:22px 22px;
    -webkit-mask-image:linear-gradient(115deg,#000 0,transparent 62%);mask-image:linear-gradient(115deg,#000 0,transparent 62%)}
  .hero-in{max-width:1000px;margin:0 auto;padding:18px 20px 104px}
  .top{display:flex;align-items:center;gap:12px;min-height:56px}
  .brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:1.0625rem;letter-spacing:-.01em}
  .logo{width:36px;height:36px;border-radius:10px;overflow:hidden;flex:0 0 auto;box-shadow:0 4px 14px -4px rgba(0,0,0,.45)}
  .logo svg{width:100%;height:100%;display:block}
  .controls{margin-left:auto;display:flex;align-items:center;gap:8px}
  .iconbtn,.langsw{min-height:44px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:inherit;text-decoration:none;
    border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);border-radius:999px;font:700 .875rem/1 inherit;transition:background .15s ease}
  .iconbtn{width:44px;justify-content:center;padding:0}
  .iconbtn svg{width:18px;height:18px}
  .langsw{padding:0 14px}
  .iconbtn:hover,.langsw:hover{background:rgba(255,255,255,.2)}
  .hero :is(a,button):focus-visible{outline-color:#fff}
  .hero-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:28px;align-items:center;margin-top:36px}
  h1{margin:0;font-size:clamp(2rem,4vw,2.8rem);line-height:1.12;letter-spacing:-.03em;font-weight:800}
  h1 em{font-style:normal;color:var(--peach);background:linear-gradient(var(--peach),var(--peach)) 0 100%/100% 3px no-repeat;padding-bottom:2px}
  .lead{margin:16px 0 0;max-width:46ch;font-size:1.0625rem;line-height:1.55;color:var(--hero-mut)}
  .cta-row{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 22px;border:0;border-radius:12px;cursor:pointer;
    background:var(--btn);color:var(--on-g);text-decoration:none;font:700 1rem/1 inherit;box-shadow:0 6px 16px -8px rgba(8,90,60,.7),inset 0 1px 0 rgba(255,255,255,.2);transition:transform .15s ease,filter .15s ease}
  .btn .i{width:18px;height:18px}
  .btn:hover{transform:translateY(-1px);filter:brightness(1.06)}
  .hero .btn{background:#fff;color:#0a5a45;box-shadow:0 8px 20px -10px rgba(0,0,0,.5)}
  .hero .btn.ghost{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.4);box-shadow:none}
  .hero .btn.ghost:hover{background:rgba(255,255,255,.2)}
  .art{width:100%;height:auto;display:block;filter:drop-shadow(0 24px 40px rgba(0,0,0,.28))}
  .art .glass{fill:rgba(255,255,255,.14);stroke:rgba(255,255,255,.34);stroke-width:1.2}
  .art .win{fill:#fff}.art .bar{fill:#e3efe9}.art .ln{fill:#d5e6dd}.art .ac{fill:url(#hg)}.art .pe{fill:var(--peach)}.art .wh{fill:#fff}
  .art .stroke{fill:none;stroke:var(--peach);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
  .art .up,.art .dot,.art .pulse{transform-box:fill-box;transform-origin:center}
  .art .up{animation:hv-up 6s ease-out infinite both}
  .art .dot{animation:hv-dot 1.3s ease-in-out infinite both}
  .art .pulse{animation:hv-pulse 3s ease-in-out infinite}
  @keyframes hv-up{0%{opacity:0;transform:translateY(10px)}14%,86%{opacity:1;transform:none}100%{opacity:0}}
  @keyframes hv-dot{0%,100%{opacity:.35}50%{opacity:1}}
  @keyframes hv-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}

  /* ── Sections ── */
  main section{margin-top:64px}
  h2{margin:0 0 20px;font-size:1.6rem;line-height:1.25;font-weight:800;letter-spacing:-.02em;scroll-margin-top:16px}
  h2::after{content:"";display:block;width:36px;height:4px;margin-top:10px;border-radius:4px;background:linear-gradient(90deg,var(--g),var(--g2))}
  h3{font-size:1.1rem;line-height:1.35}
  .glass,.card{background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--drop)}
  .card{padding:24px}
  .method{margin-bottom:16px}
  .method h3{margin:0 0 6px}
  .msub{color:var(--mut);margin:0 0 18px}
  .callout{margin:0 0 18px;padding:12px 16px;border-radius:12px;border:1px solid var(--line);border-left:5px solid var(--peach);background:var(--tint);max-width:68ch}
  pre{margin:0;background:var(--code);color:#e6f0eb;border-radius:10px;padding:12px 14px;overflow-x:auto;border:1px solid rgba(255,255,255,.07);font:600 .875rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
  .codewrap{position:relative}
  .codewrap pre{padding-right:58px;min-height:56px;white-space:pre-wrap;overflow-wrap:anywhere}
  .copy{position:absolute;top:6px;right:6px;width:44px;height:44px;display:grid;place-items:center;cursor:pointer;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.08);color:#d7e4dd;transition:background .15s ease}
  .copy:hover{background:rgba(255,255,255,.18);color:#fff}
  .copy svg{width:17px;height:17px}
  .copy.done{color:#6bdda2;border-color:rgba(107,221,162,.6)}
  .urlbox{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px;border-radius:14px;border:1.5px solid var(--line);background:var(--page)}
  .urlbox .url{flex:1 1 240px;font:700 1rem/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ink);overflow-wrap:anywhere;user-select:all}
  .copyurl{min-width:11.5rem;white-space:nowrap;min-height:44px;font-size:.9375rem;padding:0 16px}
  html:not(.js) .copyurl{display:none}
  code.inl{background:var(--tint);color:var(--g7);padding:1px 6px;border-radius:6px;font-size:.875em;font-weight:600;overflow-wrap:anywhere}
  .note{font-size:.9375rem;color:var(--mut)}
  .foot{margin-top:20px;padding-top:14px;border-top:1px solid var(--line)}.foot pre{margin-top:10px}
  .trouble{margin:0;padding-left:1.2em;display:grid;gap:8px}
  a:not(.btn):not(.langsw):not(.skip){text-underline-offset:3px}

  /* Steps: counter badge, one action, then what you will see */
  .steps{list-style:none;margin:0;padding:0;display:grid;gap:22px;counter-reset:st}
  .steps>li{counter-increment:st;position:relative;padding-left:48px;min-height:34px}
  .steps>li::before{content:counter(st);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--btn);color:var(--on-g);font:800 .9375rem/1 inherit}
  .steps>li:not(:last-child)::after{content:"";position:absolute;left:15px;top:38px;bottom:-18px;width:2px;background:var(--line)}
  .steps .act{padding-top:3px}
  .steps .act pre,.steps .act .urlbox,.steps .act .codewrap{margin:10px 0 4px}
  .see{margin:6px 0 0;color:var(--mut);font-size:.9375rem}
  .see b{color:var(--g7)}

  /* Method + app pickers (radios): selected = brand border + check + bold, not colour alone */
  .pick{border:0;margin:0;padding:0;min-width:0;display:flex;flex-wrap:wrap;gap:10px}
  .pick legend{padding:0;margin:0 0 10px;font-weight:700;font-size:1rem}
  .pick>input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
  .pick>label{min-height:44px;display:inline-flex;align-items:center;gap:8px;padding:0 18px;cursor:pointer;border:1.5px solid var(--line);border-radius:999px;background:var(--card);color:var(--ink);font-weight:600;font-size:.9375rem;transition:border-color .15s ease,background .15s ease}
  .pick>label:hover{border-color:var(--g7)}
  .pick>input:checked+label{border:2px solid var(--g7);padding:0 17px;color:var(--g7);font-weight:800;background:var(--tint)}
  .pick>input:checked+label::before{content:"\\2713";font-weight:900}
  .pick>input:focus-visible+label{outline:3px solid var(--focus);outline-offset:3px}
  .mpick{margin-bottom:18px}
  .apps .pick{margin-bottom:16px}
  @supports selector(:has(*)){
    .apps .panel{display:none}
    .apps:has(#app-claude:checked) #p-claude,.apps:has(#app-chatgpt:checked) #p-chatgpt,.apps:has(#app-gemini:checked) #p-gemini,.apps:has(#app-code:checked) #p-code,
    .apps:has(#app-editor:checked) #p-editor,.apps:has(#app-other:checked) #p-other{display:block}
    .connect:has(#method-link:checked) #mp-npx,.connect:has(#method-npx:checked) #mp-link{display:none}
  }

  /* Video (markup + behaviour in guide-video.ts) */
  .gvid{margin:0 0 20px;padding:12px;border-radius:16px;box-shadow:var(--drop)}
  .gvid-tab{font-size:.9375rem!important;border-radius:999px!important}
  .gvid-tab[aria-selected="true"]{background:var(--btn)!important;border-color:transparent!important}
  .gvid video{border-radius:10px!important}
  .gvid-cap{font-size:1rem!important}
  .gvid figcaption{font-size:.9375rem;color:var(--mut)}
  .gvid figcaption .btn{min-height:44px;padding:0 18px;font-size:.9375rem}

  /* FAQ */
  details{padding:0 18px;margin-bottom:10px}
  details summary{cursor:pointer;font-weight:600;min-height:52px;list-style:none;display:flex;align-items:center;gap:10px}
  details summary::-webkit-details-marker{display:none}
  details summary::after{content:"";margin-left:auto;flex:0 0 auto;width:9px;height:9px;border-right:2.5px solid var(--g7);border-bottom:2.5px solid var(--g7);transform:rotate(45deg);transition:transform .2s ease}
  details[open] summary::after{transform:rotate(-135deg)}
  details[open]{border-color:color-mix(in srgb,var(--g7) 45%,var(--line))}
  details p{color:var(--mut);margin:0 0 16px}

  footer{margin-top:56px;padding-top:22px;border-top:1px solid var(--line);color:var(--mut);font-size:.9375rem;display:flex;gap:10px 22px;flex-wrap:wrap;align-items:center}
  footer a{min-height:44px;display:inline-flex;align-items:center;gap:6px;color:var(--g7);font-weight:600;text-decoration:none}
  footer a:hover{text-decoration:underline}
  footer .logo{width:28px;height:28px;border-radius:8px;box-shadow:none}

  /* ── Features grid + What's new (markup from guide-features.ts) ── */
  .ftable{margin-top:-64px;position:relative;border-radius:20px}
  .ftable .fbar{padding:24px 28px 18px;border-bottom:0}
  .ftable h2{margin:4px 0 0;font-size:1.6rem}
  .feyebrow{display:inline-block;padding:3px 12px;border-radius:999px;background:var(--tint);color:var(--g7);font-size:.875rem;font-weight:700}
  .fcell{padding:22px 28px;transition:background .2s ease}
  .fcell:hover{background:color-mix(in srgb,var(--tint) 45%,var(--card))}
  .fcell h3{margin:16px 0 8px;font-size:1.1rem}
  .fart{border-radius:12px;background:radial-gradient(circle at 20% 15%,color-mix(in srgb,var(--g) 18%,var(--card)),var(--tint) 70%)}
  .flines li{font-size:1rem}
  .flines li::before{background:linear-gradient(135deg,var(--g),var(--g2))}
  .ftools code{font-size:.875rem;background:var(--page)}
  .fmore{padding:18px 28px;background:linear-gradient(90deg,color-mix(in srgb,var(--g) 14%,var(--card)),color-mix(in srgb,var(--peach) 22%,var(--card)))}
  .fmore p{font-size:1rem}
  .wn{margin-top:64px}
  .wn-list li::before{border-color:var(--g2)}
  .wn-list li:first-child::before{background:var(--g2)}
  .wn-list{margin-top:0}
  .wn-type{font-size:.875rem}.wn-d{font-size:.875rem}
  .wn-list p{font-size:1rem}

  @media(max-width:760px){
    .hero-grid{grid-template-columns:1fr;gap:20px;margin-top:20px}
    .hero-art{order:2;max-width:420px}
    .hero-in{padding-bottom:84px}
    .ftable .fbar,.fcell,.fmore{padding-left:20px;padding-right:20px}
  }
  @media(max-width:520px){
    .wrap{padding:0 14px 44px}.hero-in{padding-left:14px;padding-right:14px}
    main section{margin-top:48px}
    .ftable{margin-top:-52px}
    .card{padding:18px 16px}
    .langsw span{display:none}
    .cta-row .btn{flex:1 1 100%}
    .copyurl{flex:1 1 100%}
  }
  @media(prefers-reduced-motion:reduce){
    *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
    .art .up{opacity:1}
  }
`;

const HERO_ART = `<svg class="art" viewBox="0 0 460 330" aria-hidden="true" focusable="false">
    <defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3FBB57"/><stop offset="1" stop-color="#108B67"/></linearGradient></defs>
    <rect class="glass" x="4" y="34" width="196" height="262" rx="22"/>
    <circle class="wh" cx="26" cy="58" r="5" opacity=".9"/><rect class="wh" x="38" y="54" width="52" height="8" rx="4" opacity=".6"/>
    <g class="up"><rect class="wh" x="52" y="84" width="130" height="50" rx="14"/><rect class="ln" x="64" y="98" width="86" height="7" rx="3.5"/><rect class="ln" x="64" y="113" width="56" height="7" rx="3.5"/></g>
    <g class="up" style="animation-delay:.7s"><rect class="glass" x="22" y="150" width="140" height="62" rx="14"/><rect class="wh" x="34" y="164" width="104" height="7" rx="3.5" opacity=".85"/><rect class="pe" x="34" y="179" width="44" height="14" rx="7"/><circle class="wh dot" cx="104" cy="199" r="3"/><circle class="wh dot" style="animation-delay:.2s" cx="116" cy="199" r="3"/><circle class="wh dot" style="animation-delay:.4s" cx="128" cy="199" r="3"/></g>
    <rect class="glass" x="18" y="248" width="164" height="32" rx="16"/><circle class="pe" cx="164" cy="264" r="10"/><path d="m160 264 8 0m-3-3 3 3-3 3" fill="none" stroke="#0a5a45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="stroke" d="M214 165c14-16 22-16 36 0" opacity=".95"/><path class="stroke" d="m243 156 8 9-11 3"/>
    <rect class="win" x="258" y="6" width="198" height="300" rx="18"/><path class="bar" d="M258 24a18 18 0 0 1 18-18h162a18 18 0 0 1 18 18v10H258z"/>
    <circle class="pe" cx="274" cy="20" r="3.5"/><circle class="ac" cx="286" cy="20" r="3.5"/><circle class="ln" cx="298" cy="20" r="3.5"/>
    <rect class="ac" x="270" y="44" width="18" height="18" rx="5"/><rect class="ln" x="296" y="50" width="50" height="6" rx="3"/>
    <circle class="bar" cx="432" cy="53" r="11"/><path d="M425 48h2.5l2 7h6l1.6-5h-9.6" fill="none" stroke="#108B67" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle class="pe" cx="440" cy="44" r="4.5"/>
    <g class="up" style="animation-delay:.9s"><rect class="ac" x="270" y="74" width="174" height="66" rx="12"/><rect class="wh" x="284" y="88" width="104" height="10" rx="5"/><rect class="wh" x="284" y="105" width="78" height="7" rx="3.5" opacity=".7"/><rect class="pe" x="284" y="118" width="56" height="14" rx="7"/></g>
    <g class="up" style="animation-delay:1.5s"><rect class="bar" x="270" y="152" width="82" height="98" rx="10"/><rect class="ln" x="278" y="160" width="66" height="40" rx="6"/><circle class="ac" cx="311" cy="180" r="9"/><rect class="ln" x="278" y="208" width="52" height="5" rx="2.5"/><rect class="ac" x="278" y="222" width="38" height="14" rx="7"/>
      <rect class="bar" x="362" y="152" width="82" height="98" rx="10"/><rect class="ln" x="370" y="160" width="66" height="40" rx="6"/><rect class="ac" x="396" y="170" width="18" height="20" rx="4"/><rect class="ln" x="370" y="208" width="44" height="5" rx="2.5"/><rect class="ac" x="370" y="222" width="38" height="14" rx="7"/></g>
    <g class="up" style="animation-delay:2.1s"><rect class="ac" x="270" y="264" width="174" height="30" rx="15"/><rect class="wh" x="322" y="276" width="70" height="6" rx="3"/></g>
    <circle class="pe pulse" cx="440" cy="312" r="13"/><path d="M432 306h2.5l2 8h7l1.8-6h-10.3" fill="none" stroke="#0a5a45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

export function guideHtml(origin: string, lang: Lang = "vi"): string {
  const L = normalizeLang(lang);
  const t = T[L];
  const m = META[L];
  const faq = FAQ[L];
  const endpoint = `${origin}/mcp`;
  const ogImage = `${origin}/og.png`;
  const otherLang: Lang = L === "vi" ? "en" : "vi";
  const otherHref = otherLang === "en" ? "?lang=en" : "?lang=vi";
  const canonical = `${origin}/${L === "en" ? "?lang=en" : ""}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "WebCake Storefront MCP",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Windows, macOS, Linux",
        description: m.desc,
        url: canonical,
        image: ogImage,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        author: {
          "@type": "Organization",
          name: "WebCake",
          url: "https://webcake.io",
        },
        softwareHelp: DOCS_URL,
        installUrl: NPM_URL,
      },
      {
        "@type": "WebSite",
        name: "WebCake Storefront MCP",
        url: `${origin}/`,
        inLanguage: L,
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
  const jsonLdScript = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

  const urlBox = `<div class="urlbox"><code class="url">${endpoint}</code><button type="button" class="btn copyurl" data-copy="${endpoint}">${icon("copy")} ${t.copyUrl}</button></div>`;
  const fill = (s: string) =>
    s
      .replaceAll("{URLBOX}", urlBox)
      .replaceAll("{CC_CMD}", `<pre>${CLAUDE_CODE_CMD}</pre>`)
      .replaceAll("{CURSOR_JSON}", `<pre>${CURSOR_JSON}</pre>`)
      .replaceAll("{VSCODE_JSON}", `<pre>${VSCODE_JSON}</pre>`)
      .replaceAll("{WINDSURF_JSON}", `<pre>${WINDSURF_JSON}</pre>`)
      .replaceAll("{GEMINI_CMD}", `<pre>${GEMINI_CMD}</pre>`)
      .replaceAll("{INSTALL_CMD}", `<pre>${INSTALL_CMD}</pre>`)
      .replaceAll("{ENDPOINT}", endpoint);
  const steps = (items: Step[]) =>
    `<ol class="steps">${items
      .map(([act, see]) => `<li><div class="act">${fill(act)}</div><p class="see"><b>✓ ${t.see}</b> ${fill(see)}</p></li>`)
      .join("")}</ol>`;

  return `<!doctype html>
<html lang="${L}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script>(function(){document.documentElement.classList.add('js');try{var t=localStorage.getItem('wc-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}try{if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}})();</script>
<title>${m.title}</title>
<meta name="description" content="${m.desc}">
<meta name="keywords" content="${m.keywords}">
<meta name="author" content="WebCake">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#0B7A57">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="vi" href="${origin}/">
<link rel="alternate" hreflang="en" href="${origin}/?lang=en">
<link rel="alternate" hreflang="x-default" href="${origin}/">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WebCake Storefront MCP">
<meta property="og:title" content="${m.title}">
<meta property="og:description" content="${m.desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${m.title}">
<meta property="og:locale" content="${META[L].locale}">
<meta property="og:locale:alternate" content="${META[otherLang].locale}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${m.title}">
<meta name="twitter:description" content="${m.desc}">
<meta name="twitter:image" content="${ogImage}">
<meta name="twitter:image:alt" content="${m.title}">
<script type="application/ld+json">${jsonLdScript}</script>
<style>
${FEATURES_CSS}
${PAGE_CSS}
</style></head>
<body data-copied="${t.copied}">
<a class="skip" href="#main">${t.skip}</a>
<header class="hero">
  <div class="hero-in">
    <div class="top">
      <span class="brand"><span class="logo">${ICON_SVG}</span>WebCake Storefront MCP</span>
      <div class="controls">
        <button class="iconbtn" id="theme" type="button" aria-label="${L === "vi" ? "Đổi giao diện sáng / tối" : "Switch light / dark theme"}">${icon("moon")}</button>
        <a class="langsw" href="${otherHref}" hreflang="${otherLang}" rel="alternate">${icon("globe")} <span>${t.switchLabel}</span></a>
      </div>
    </div>
    <div class="hero-grid">
      <div>
        <h1>${t.heroH1}</h1>
        <p class="lead">${t.heroSub}</p>
        <div class="cta-row">
          <a class="btn" href="#connect">${icon("rocket")} ${t.ctaStart}</a>
          <a class="btn ghost" href="#features">${t.ctaFeat}</a>
        </div>
      </div>
      <div class="hero-art">${HERO_ART}</div>
    </div>
  </div>
</header>
<div class="wrap">

  <main id="main" tabindex="-1">
  ${featuresHtml({ eyebrow: t.featEyebrow, h2: t.featH2, cells: t.feat, more: t.featMore, cta: t.featCta })}
  ${howHtml({ h2: t.howH2, aria: t.howAria, nodes: t.howNodes, steps: t.howSteps })}

  <section class="connect" aria-labelledby="connect">
  <h2 id="connect">${t.connectH2}</h2>
  <div id="guide-video">${guideVideoHtml(lang)}</div>
  <fieldset class="pick mpick">
    <legend>${t.methodPick}</legend>
    <input type="radio" name="method" id="method-link" class="sr-only" checked><label for="method-link">${t.methods[0]}</label>
    <input type="radio" name="method" id="method-npx" class="sr-only"><label for="method-npx">${t.methods[1]}</label>
  </fieldset>
  <div class="mpanel" id="mp-link">
    <p class="msub">${t.connectSub}</p>
    <div class="apps">
      <fieldset class="pick">
        <legend>${t.pick}</legend>
        ${t.apps
          .map(
            (ap, i) =>
              `<input type="radio" name="app" id="app-${ap.id}" class="sr-only"${i === 0 ? " checked" : ""}><label for="app-${ap.id}">${ap.tab}</label>`,
          )
          .join("\n      ")}
      </fieldset>
      ${t.apps
        .map(
          (ap) => `<section class="glass card method panel" id="p-${ap.id}" aria-labelledby="h-${ap.id}">
        <h3 id="h-${ap.id}">${ap.h}</h3>
        <p class="msub">${ap.sub}</p>
        ${ap.note ? `<p class="callout"><b>${L === "vi" ? "Lưu ý:" : "Note:"}</b> ${ap.note}</p>` : ""}
        ${steps(ap.steps)}
        ${ap.foot ? `<div class="note foot">${fill(ap.foot)}</div>` : ""}
      </section>`,
        )
        .join("\n    ")}
    </div>

    <section class="glass card method" aria-labelledby="h-trouble">
      <h3 id="h-trouble">${t.troubleH}</h3>
      <ul class="trouble">${t.trouble.map((x) => `<li>${fill(x)}</li>`).join("")}</ul>
    </section>
  </div>
  <div class="mpanel" id="mp-npx">
    <section class="glass card method" aria-labelledby="h-npx">
      <h3 id="h-npx">${t.npxH}</h3>
      <p class="msub">${t.npxSub}</p>
      ${steps(t.npxSteps)}
    </section>
  </div>
  </section>

  ${changelogHtml(CHANGELOG, L, GITHUB_URL)}

  <section>
  <h2 id="faq">${t.faqH2}</h2>
  ${faq.map((f) => `<details class="glass"><summary>${f.q}</summary><p>${f.a}</p></details>`).join("\n  ")}
  </section>
  </main>

  <footer>
    <span class="logo">${ICON_SVG}</span>
    <span>Endpoint: <code class="inl">${endpoint}</code></span>
    <a href="${DOCS_URL}">${icon("book")} ${t.footGuide}</a>
    <a href="${GITHUB_URL}">${icon("github")} GitHub</a>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>${CHANGELOG[0] ? `
    <span>v${CHANGELOG[0].v}</span>` : ""}
  </footer>

</div>
<p class="sr-only" id="live" aria-live="polite"></p>
<script>
(function(){
  var live=document.getElementById('live'),COPIED=document.body.getAttribute('data-copied')||'Copied';
  function say(){if(!live)return;live.textContent='';setTimeout(function(){live.textContent=COPIED;},50);}
  var COPY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var DONE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  function copyText(t){
    if(navigator.clipboard&&navigator.clipboard.writeText){return navigator.clipboard.writeText(t);}
    return new Promise(function(res,rej){try{var ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);res();}catch(e){rej(e);}});
  }
  document.querySelectorAll('pre').forEach(function(pre){
    var w=document.createElement('div');w.className='codewrap';
    pre.parentNode.insertBefore(w,pre);w.appendChild(pre);
    var b=document.createElement('button');b.type='button';b.className='copy';b.setAttribute('aria-label','Copy');b.innerHTML=COPY;
    b.addEventListener('click',function(){
      copyText(pre.innerText).then(function(){say();b.classList.add('done');b.innerHTML=DONE;setTimeout(function(){b.classList.remove('done');b.innerHTML=COPY;},1400);}).catch(function(){});
    });
    w.appendChild(b);
  });
  document.querySelectorAll('.copyurl').forEach(function(b){
    var label=b.innerHTML;
    b.addEventListener('click',function(){
      copyText(b.getAttribute('data-copy')).then(function(){say();b.innerHTML=DONE+' '+COPIED;setTimeout(function(){b.innerHTML=label;},1600);}).catch(function(){});
    });
  });

  // The method switch and the video tabs mirror each other (guide-video.ts fires gvid:pick).
  var mr=[document.getElementById('method-link'),document.getElementById('method-npx')];
  mr.forEach(function(r,i){if(r)r.addEventListener('change',function(){var tb=document.querySelectorAll('.gvid-tab')[i];if(tb&&tb.getAttribute('aria-selected')!=='true')tb.click();});});
  document.addEventListener('gvid:pick',function(e){var r=mr[e.detail.index];if(r)r.checked=true;});

  var SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  var MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  var html=document.documentElement,tBtn=document.getElementById('theme');
  function effective(){return html.getAttribute('data-theme')||(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}
  function paint(){if(tBtn)tBtn.innerHTML=effective()==='dark'?SUN:MOON;}
  paint();
  if(tBtn)tBtn.addEventListener('click',function(){var next=effective()==='dark'?'light':'dark';html.setAttribute('data-theme',next);try{localStorage.setItem('wc-theme',next);}catch(e){}paint();});

  var SKEY='wc-scroll:'+location.pathname+location.search;
  try{var y=sessionStorage.getItem(SKEY);if(y!==null)window.scrollTo(0,parseFloat(y)||0);}catch(e){}
  function saveScroll(){try{sessionStorage.setItem(SKEY,String(window.scrollY));}catch(e){}}
  window.addEventListener('beforeunload',saveScroll);
  window.addEventListener('pagehide',saveScroll);

  window.addEventListener('load',function(){requestAnimationFrame(function(){html.classList.add('smooth');});});

})();
</script>
</body></html>`;
}

/**
 * Social card SVG — 1200x630 for og:image / twitter:image.
 * Served at /og.svg by http.ts.
 */
export function ogImageSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop stop-color="#0a2c22"/><stop offset="1" stop-color="#0b6b52"/>
    </linearGradient>
    <radialGradient id="glow" cx="0" cy="0" r="1" gradientTransform="translate(960 70) rotate(130) scale(620)" gradientUnits="userSpaceOnUse">
      <stop stop-color="#3FBB57" stop-opacity="0.45"/><stop offset="1" stop-color="#3FBB57" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g transform="translate(90 96)">
    <svg x="0" y="0" width="80" height="80" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <rect width="32" height="32" rx="7" fill="url(#sg2)"/>
      <defs><linearGradient id="sg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#108B67"/>
        <stop offset="100%" stop-color="#14a87c"/>
      </linearGradient></defs>
      <text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="17" fill="white">S</text>
      <circle cx="24" cy="9" r="4" fill="#FFD591"/>
    </svg>
    <text x="100" y="42" fill="#ffffff" font-size="40" font-weight="800" letter-spacing="-1">WebCake Storefront MCP</text>
    <text x="100" y="74" fill="#9fe6bd" font-size="22" font-weight="600">Tạo website bán hàng chỉ bằng cách trò chuyện · Build your store just by chatting</text>
  </g>
  <text x="90" y="300" fill="#ffffff" font-size="64" font-weight="800" letter-spacing="-2">Bạn nói điều mình muốn —</text>
  <text x="90" y="380" fill="#ffffff" font-size="64" font-weight="800" letter-spacing="-2">AI dựng trang, kiểm tra,</text>
  <text x="90" y="460" fill="#FFD591" font-size="64" font-weight="800" letter-spacing="-2">đăng lên là xong.</text>
  <text x="90" y="534" fill="#b4c8bf" font-size="28" font-weight="500">Không cần kéo-thả · Không cần biết lập trình · Luôn xem trước khi lưu</text>
  <g transform="translate(90 560)">
    <rect width="540" height="52" rx="12" fill="#ffffff"/>
    <text x="270" y="34" fill="#0a5a45" font-size="22" font-weight="700" text-anchor="middle">store.toolvn.io.vn</text>
  </g>
  <text x="1110" y="600" fill="#7f9a8f" font-size="22" font-weight="600" text-anchor="end">github.com/vuluu2k/webcake-storefront-mcp</text>
</svg>`;
}

/**
 * Favicon SVG — the branded "S" mark with yellow dot.
 * Served at /favicon.svg and /favicon.ico by http.ts.
 */
// Raster icon (192px, generated from ICON_SVG) — shared by /favicon.ico and serverInfo.icons.
export const ICON_PNG = readFileSync(new URL("./icon.png", import.meta.url));

// The 1200x630 social card, rendered from ogImageSvg() and committed (PNG unfurls on Facebook/X/Zalo; SVG does not).
export const OG_PNG = (() => {
  try {
    return readFileSync(new URL("./og.png", import.meta.url));
  } catch {
    return null;
  }
})();

export function faviconSvg(): string {
  return ICON_SVG;
}

/**
 * landingHtml(origin, lang?) — kept for backward compatibility.
 * Delegates to the bilingual guideHtml().
 */
export function landingHtml(origin = "", lang?: Lang): string {
  return guideHtml(origin, normalizeLang(lang));
}
