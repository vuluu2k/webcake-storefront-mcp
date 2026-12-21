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
 * can be indexed. ogImageSvg() is served at /og.svg; /og.png if you rasterize it.
 *
 * Inline CSS + JS, no fonts or trackers, so it loads instantly. The only extra download
 * is three.js from jsDelivr for the 3D scene, fetched when that section nears the
 * viewport (see web-guide-scene.ts).
 */

import { readFileSync } from "node:fs";
import { GLASS_CSS, SCENE_JS, sceneHtml } from "./web-guide-scene.js";
import { guideVideoHtml } from "./guide-video.js";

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
function tile(name: string): string {
  return `<span class="ic">${icon(name)}</span>`;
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
  sub: string;
  running: string;
  leadPre: string;
  leadGrad: string;
  leadPost: string;
  ctaStart: string;
  ctaStar: string;
  flowH2: string;
  howH2: string;
  how: Array<{ icon: string; t: string; d: string }>;
  buildH2: string;
  uses: Array<{ icon: string; t: string; e: string }>;
  connectH2: string;
  connectSub: string;
  pick: string;
  apps: Array<{ id: string; tab: string; h: string; sub: string; note?: string; steps: Step[]; foot?: string }>;
  see: string;
  copyUrl: string;
  copied: string;
  troubleH: string;
  trouble: string[];
  advSum: string;
  advSteps: Step[];
  skip: string;
  toolsH2: string;
  toolsSub: string;
  toolGroups: Array<{ icon: string; t: string; d: string }>;
  promptH2: string;
  promptSub: string;
  promptEx: string;
  faqH2: string;
  newH2: string;
  newBadge: string;
  clMore: string;
  starH2: string;
  starP: string;
  starBtn: string;
  footGuide: string;
  switchLabel: string;
  nav: Array<{ href: string; label: string }>;
};

const T: Record<Lang, Strings> = {
  vi: {
    sub: "Dựng cả một cửa hàng online — sản phẩm, danh mục, trang, bài viết — chỉ bằng cách trò chuyện. Không cần biết lập trình.",
    running: "Đang hoạt động",
    leadPre:
      "Bạn nói ý tưởng, trợ lý AI dựng nguyên một cửa hàng trên WebCake — tạo sản phẩm, danh mục và trang bán hàng có ảnh — bạn xem trước rồi ",
    leadGrad: "đăng lên là bán",
    leadPost:
      ". Không kéo-thả, không học gì thêm — nhanh hơn thuê người làm web cả tuần.",
    ctaStart: "Bắt đầu ngay",
    ctaStar: "Tặng sao trên GitHub",
    flowH2: "Từ một câu nói đến trang web thật",
    howH2: "Tại sao dùng được ngay, không lo hỏng",
    how: [
      {
        icon: "cart",
        t: "Dữ liệu thật, không phải shop rỗng",
        d: "Trợ lý tạo luôn sản phẩm, danh mục và bài viết kèm ảnh — nên lưới sản phẩm, danh mục, blog hiện nội dung thật ngay, trông như một shop đang chạy.",
      },
      {
        icon: "check2",
        t: "Chuẩn trên mọi thiết bị",
        d: "Trang dựng đúng mô hình lưới của WebCake và tự tối ưu cho desktop, laptop, tablet và điện thoại — không lo vỡ layout.",
      },
      {
        icon: "shield",
        t: "An toàn — luôn xem trước khi lưu",
        d: "Mọi thay đổi đều hiển thị để bạn xem trước. Chưa xác nhận thì cửa hàng chưa bị đụng tới — bạn hoàn toàn kiểm soát.",
      },
      {
        icon: "edit",
        t: "Chỉnh đúng chỗ, xuất bản tức thì",
        d: "Nói \"đổi nút sang tím\" hay \"thêm phần đánh giá\" — chỉ chỗ đó đổi. Ưng rồi bảo \"đăng lên\" là cửa hàng live ngay.",
      },
    ],
    buildH2: "Bạn dựng được cả một cửa hàng",
    uses: [
      {
        icon: "server",
        t: "Cả cửa hàng từ con số 0",
        e: '"Tạo cho tôi cửa hàng thời trang mới — vài danh mục, ít sản phẩm có ảnh và giá, rồi dựng trang chủ."',
      },
      {
        icon: "cart",
        t: "Sản phẩm & danh mục có ảnh",
        e: '"Thêm 6 sản phẩm áo thun vào danh mục \"Áo thun\" — kèm ảnh, giá và mô tả."',
      },
      {
        icon: "window",
        t: "Trang chủ bán hàng",
        e: '"Tạo trang chủ — banner, lưới danh mục, sản phẩm nổi bật và bài viết mới."',
      },
      {
        icon: "layers",
        t: "Bộ trang bán hàng đầy đủ",
        e: '"Dựng đủ bộ: trang sản phẩm, danh mục, giỏ hàng, thanh toán và cảm ơn."',
      },
      {
        icon: "flame",
        t: "Trang flash sale",
        e: '"Tạo trang flash sale — đồng hồ đếm ngược, sản phẩm giảm giá, nút mua dính cố định."',
      },
      {
        icon: "newspaper",
        t: "Blog & bài viết",
        e: '"Tạo chuyên mục blog và 3 bài viết có ảnh bìa, rồi gắn vào trang blog."',
      },
      {
        icon: "shield",
        t: "Trang thành viên",
        e: '"Tạo trang đăng nhập, đăng ký và lịch sử đơn hàng cho khách."',
      },
      {
        icon: "wand",
        t: "Rồi chỉnh & đăng lên",
        e: '"…\"đổi màu nút\", \"thêm phần hỏi đáp\" rồi \"đăng lên cửa hàng\" — xong."',
      },
    ],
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
          ["<b>Mở Claude</b>, vào <b>Cài đặt (Settings)</b> rồi chọn <b>Trình kết nối (Connectors)</b>.", "danh sách trình kết nối của bạn."],
          ["<b>Bấm “Thêm trình kết nối tùy chỉnh” (Add custom connector).</b>", "một ô hỏi tên và đường link."],
          ['<b>Điền tên</b> <code class="inl">WebCake Storefront</code> và <b>dán đường link kết nối</b> này:{URLBOX}', "tên và đường link đã nằm trong ô."],
          ["<b>Bấm “Thêm” (Add)</b>, rồi bấm <b>“Kết nối” (Connect)</b> cạnh WebCake Storefront.", "trang đăng nhập WebCake mở ra."],
          ["<b>Đăng nhập WebCake</b> và bấm <b>“Cho phép”</b>.", "quay lại Claude, WebCake Storefront ghi là đã kết nối. Xong! Hãy thử nói “Tạo cho tôi trang sản phẩm…”."],
        ],
      },
      {
        id: "chatgpt",
        tab: "ChatGPT",
        h: "ChatGPT (trên web, chatgpt.com)",
        sub: "Làm trên trình duyệt ở chatgpt.com. App ChatGPT trên điện thoại chưa thêm được kết nối này.",
        steps: [
          ["<b>Copy đường link kết nối</b>:{URLBOX}", "nút đổi thành “Đã copy”."],
          ['<b>Mở <a href="https://chatgpt.com/plugins">chatgpt.com/plugins</a></b> (Plugins) rồi bấm dấu <b>+</b>.', "danh sách plugin và nút thêm mới."],
          ["<b>Chọn “Add custom MCP server”</b>, gõ tên <code class=\"inl\">WebCake Storefront</code>, dán đường link và chọn đăng nhập kiểu <b>OAuth</b>.", "tên và đường link đã nằm trong ô."],
          ["<b>Bấm “Kết nối” (Connect)</b>, đăng nhập WebCake rồi bấm <b>“Cho phép”</b>.", "WebCake Storefront có trong danh sách plugin, kèm dấu ✓."],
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
          ["<b>Bấm “Kết nối” (Connect)</b>, đăng nhập WebCake rồi bấm <b>“Cho phép”</b>.", "WebCake Storefront có trong danh sách trình kết nối."],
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
          ["<b>Đăng nhập WebCake</b> và bấm <b>“Cho phép”</b>.", "quay lại Claude Code, webcake-storefront ghi là connected (đã kết nối)."],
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
          ["<b>Đăng nhập WebCake</b> và bấm <b>“Cho phép”</b>.", "webcake-storefront ghi là đã kết nối và có danh sách công cụ."],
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
          ["<b>Bấm nút Kết nối hoặc Đăng nhập</b> app hiện ra, đăng nhập WebCake rồi bấm <b>“Cho phép”</b>.", "app báo webcake-storefront đã kết nối."],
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
      "App vẫn không có nút đăng nhập? Dùng cách cài trên máy tính ngay bên dưới.",
    ],
    advSum: "Nâng cao: cài trên máy tính bằng một lệnh (cần Node.js)",
    advSteps: [
      ["<b>Cài Node.js 18+</b> (miễn phí, tải ở nodejs.org) nếu máy chưa có.", "lệnh <code class=\"inl\">node -v</code> chạy được trong Terminal."],
      ["<b>Mở Terminal</b>, dán lệnh này rồi nhấn Enter:{INSTALL_CMD}", "trình duyệt mở trang kết nối WebCake."],
      ["<b>Bấm “Kết nối”</b> trên trang vừa mở (đăng nhập WebCake nếu được hỏi). Không phải gõ hay dán mã nào.", "Terminal báo đã cài vào các app AI có trên máy (Claude, Cursor, Windsurf…)."],
      ["<b>Mở lại app AI.</b>", "webcake-storefront có trong danh sách công cụ."],
    ],
    skip: "Bỏ qua, đến nội dung chính",
    toolsH2: "Trợ lý có thể giúp bạn làm gì",
    toolsSub:
      "Nói chuyện bình thường với trợ lý — bạn không cần biết tên công cụ hay lệnh nào cả.",
    toolGroups: [
      {
        icon: "layers",
        t: "Tạo & sửa trang",
        d: "Dựng trang mới, thêm phần, sửa bố cục, thay nội dung, xuất bản lên cửa hàng.",
      },
      {
        icon: "window",
        t: "Quản lý trang web",
        d: "Xem danh sách trang, tìm và sửa từng phần, thêm CSS/JS riêng, quản lý các phần dùng chung.",
      },
      {
        icon: "cart",
        t: "Tạo & quản lý sản phẩm",
        d: "Tạo sản phẩm, danh mục, combo, khuyến mãi (kèm ảnh); xem đơn hàng, bộ sưu tập và thông tin khách hàng.",
      },
      {
        icon: "newspaper",
        t: "Viết bài blog & media",
        d: "Tạo và sửa bài viết, tìm ảnh miễn phí (Pexels), tải ảnh lên, đổi giao diện cửa hàng.",
      },
      {
        icon: "server",
        t: "Tính năng nâng cao",
        d: "Viết & chạy code phía server (HTTP functions) cho cửa hàng của bạn.",
      },
      {
        icon: "terminal",
        t: "Chuyển đổi cửa hàng",
        d: "Xem thông tin hiện tại, chuyển giữa các site, cập nhật tài khoản.",
      },
      {
        icon: "mail",
        t: "Gửi email tự động",
        d: "Gửi email thông báo đơn hàng, xác nhận đăng ký và các email giao dịch khác.",
      },
    ],
    promptH2: "Ví dụ — nói với trợ lý như thế này",
    promptSub:
      "Bạn có thể nói tự nhiên bằng tiếng Việt. Ví dụ, dựng cả cửa hàng:",
    promptEx:
      "Tạo cho tôi một cửa hàng WebCake mới cho thương hiệu [tên thương hiệu].\nTạo 2-3 danh mục, mỗi danh mục vài sản phẩm có ảnh, giá và mô tả.\nDựng trang chủ: banner, lưới danh mục, sản phẩm nổi bật và mục bài viết mới.\nThêm 1 chuyên mục blog với 1 bài viết.\nKiểm tra kỹ rồi xuất bản lên cửa hàng giúp tôi.",
    faqH2: "Câu hỏi thường gặp",
    newH2: "Có gì mới",
    newBadge: "MỚI",
    clMore: "Xem tất cả thay đổi",
    starH2: "Thấy hữu ích? Tặng dự án một ngôi sao nhé",
    starP:
      "Đây là dự án miễn phí, mã nguồn mở — mỗi ngôi sao là một lời động viên để dự án tiếp tục phát triển và giúp nhiều người tìm ra nó hơn.",
    starBtn: "Tặng sao trên GitHub",
    footGuide: "Tài liệu",
    switchLabel: "English",
    nav: [
      { href: "#flow", label: "Cách hoạt động" },
      { href: "#how", label: "Vì sao tin" },
      { href: "#build", label: "Tạo được gì" },
      { href: "#connect", label: "Kết nối" },
      { href: "#tools", label: "Trợ lý làm gì" },
      { href: "#new", label: "Có gì mới" },
      { href: "#faq", label: "Hỏi đáp" },
    ],
  },
  en: {
    sub: "Build a whole online store — products, categories, pages, blog posts — just by chatting. No coding required.",
    running: "Up and running",
    leadPre:
      "You describe your idea, your AI assistant builds an entire store on WebCake — creating products, categories and shop pages with images — you preview it and ",
    leadGrad: "publish it — done",
    leadPost:
      ". No dragging blocks, nothing to learn — faster than waiting weeks for a web agency.",
    ctaStart: "Get started",
    ctaStar: "Star on GitHub",
    flowH2: "From one sentence to a live page",
    howH2: "Why you can trust it straight away",
    how: [
      {
        icon: "cart",
        t: "Real data, not an empty shell",
        d: "The assistant also creates products, categories and blog posts with images — so product grids, category tiles and the blog show real content immediately, like a store that's already trading.",
      },
      {
        icon: "check2",
        t: "Looks right on every device",
        d: "Pages are built on WebCake's real grid model and auto-tuned for desktop, laptop, tablet and phone — no broken layouts.",
      },
      {
        icon: "shield",
        t: "Safe — always preview before saving",
        d: "Every change is shown to you first. Nothing touches your store until you confirm — you stay in full control.",
      },
      {
        icon: "edit",
        t: "Precise edits, instant publish",
        d: "Say \"make the button purple\" or \"add a reviews section\" — only that spot changes. Happy? Say \"publish\" and your store is live.",
      },
    ],
    buildH2: "You build a whole store",
    uses: [
      {
        icon: "server",
        t: "A whole store from scratch",
        e: '"Build me a new fashion store — a few categories, some products with images and prices, then a homepage."',
      },
      {
        icon: "cart",
        t: "Products & categories with images",
        e: '"Add 6 t-shirt products to the \"T-shirts\" category — with images, prices and descriptions."',
      },
      {
        icon: "window",
        t: "Store homepage",
        e: '"Create a homepage — banner, category grid, featured products and latest posts."',
      },
      {
        icon: "layers",
        t: "A full set of shop pages",
        e: '"Build the full set: product page, category, cart, checkout and thank-you."',
      },
      {
        icon: "flame",
        t: "Flash sale page",
        e: '"Create a flash sale page — countdown timer, discounted products, sticky buy button."',
      },
      {
        icon: "newspaper",
        t: "Blog & articles",
        e: '"Create a blog category and 3 articles with cover images, then wire up the blog page."',
      },
      {
        icon: "shield",
        t: "Member pages",
        e: '"Create login, register and order-history pages for customers."',
      },
      {
        icon: "wand",
        t: "Then tweak & publish",
        e: '"…\"change the button colour\", \"add an FAQ\", then \"publish to my store\" — done."',
      },
    ],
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
          ["<b>Open Claude</b>, go to <b>Settings</b> and choose <b>Connectors</b>.", "your list of connectors."],
          ["<b>Click “Add custom connector”.</b>", "a box asking for a name and a link."],
          ['<b>Type the name</b> <code class="inl">WebCake Storefront</code> and <b>paste this connection link</b>:{URLBOX}', "the name and the link are in the box."],
          ["<b>Click “Add”</b>, then click <b>“Connect”</b> next to WebCake Storefront.", "the WebCake sign-in page opens."],
          ["<b>Sign in to WebCake</b> and click <b>“Allow”</b>.", "back in Claude, WebCake Storefront shows as connected. Done! Try saying “Create a product page for…”."],
        ],
      },
      {
        id: "chatgpt",
        tab: "ChatGPT",
        h: "ChatGPT (on the web, chatgpt.com)",
        sub: "Do this in the browser at chatgpt.com. The ChatGPT phone app can’t add this connection yet.",
        steps: [
          ["<b>Copy the connection link</b>:{URLBOX}", "the button changes to “Copied”."],
          ['<b>Open <a href="https://chatgpt.com/plugins">chatgpt.com/plugins</a></b> (Plugins) and click <b>+</b>.', "your plugins and a button to add one."],
          ["<b>Choose “Add custom MCP server”</b>, type the name <code class=\"inl\">WebCake Storefront</code>, paste the link and pick <b>OAuth</b> sign-in.", "the name and the link are in the box."],
          ["<b>Click “Connect”</b>, sign in to WebCake and click <b>“Allow”</b>.", "WebCake Storefront in your plugin list, with a ✓."],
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
          ["<b>Click “Connect”</b>, sign in to WebCake and click <b>“Allow”</b>.", "WebCake Storefront in your list of connectors."],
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
          ["<b>Sign in to WebCake</b> and click <b>“Allow”</b>.", "back in Claude Code, webcake-storefront shows as connected."],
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
          ["<b>Sign in to WebCake</b> and click <b>“Allow”</b>.", "webcake-storefront shows as connected, with its list of tools."],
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
          ["<b>Click the Connect or Sign in button</b> the app shows, sign in to WebCake and click <b>“Allow”</b>.", "the app shows webcake-storefront as connected."],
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
      "Still no sign-in button in your app? Use the computer install just below.",
    ],
    advSum: "Advanced: install on your computer with one command (needs Node.js)",
    advSteps: [
      ["<b>Install Node.js 18+</b> (free, from nodejs.org) if you don’t have it yet.", "<code class=\"inl\">node -v</code> works in Terminal."],
      ["<b>Open Terminal</b>, paste this command and press Enter:{INSTALL_CMD}", "your browser opens the WebCake connect page."],
      ["<b>Click “Connect”</b> on the page that opens (sign in to WebCake if asked). Nothing to type or paste.", "Terminal says it set up the AI apps on your computer (Claude, Cursor, Windsurf…)."],
      ["<b>Reopen your AI app.</b>", "webcake-storefront in the tools list."],
    ],
    skip: "Skip to main content",
    toolsH2: "What your assistant can help you do",
    toolsSub:
      "Just talk to your assistant naturally — you don't need to know any tool names or commands.",
    toolGroups: [
      {
        icon: "layers",
        t: "Create & edit pages",
        d: "Build new pages, add sections, rearrange layouts, update content, publish to your store.",
      },
      {
        icon: "window",
        t: "Manage your website",
        d: "Browse your pages, find and update specific sections, add custom CSS/JS, manage shared sections.",
      },
      {
        icon: "cart",
        t: "Create & manage products",
        d: "Create products, categories, bundles and promotions (with images); view orders, collections and customer info.",
      },
      {
        icon: "newspaper",
        t: "Blog posts & media",
        d: "Write and edit blog articles, find free photos (Pexels), upload images, switch store themes.",
      },
      {
        icon: "server",
        t: "Advanced features",
        d: "Write and run server-side code (HTTP functions) for your store.",
      },
      {
        icon: "terminal",
        t: "Switch stores",
        d: "Check current context, switch between your sites, update account credentials.",
      },
      {
        icon: "mail",
        t: "Automated emails",
        d: "Send order confirmations, sign-up notifications, and other transactional emails.",
      },
    ],
    promptH2: "Example — here's what to say to your assistant",
    promptSub: "You can speak naturally. For example, build a whole store:",
    promptEx:
      "Create a new WebCake store for [brand name].\nCreate 2-3 categories, each with a few products that have images, prices and descriptions.\nBuild the homepage: banner, category grid, featured products and a latest-posts section.\nAdd a blog category with one article.\nCheck everything, then publish it to my store.",
    faqH2: "Frequently asked questions",
    newH2: "What's new",
    newBadge: "NEW",
    clMore: "See all changes",
    starH2: "Find it useful? Give the project a star",
    starP:
      "It's a free, open-source project — every star is a little encouragement to keep it growing and helps more people find it.",
    starBtn: "Star on GitHub",
    footGuide: "Docs",
    switchLabel: "Tiếng Việt",
    nav: [
      { href: "#flow", label: "How it works" },
      { href: "#how", label: "Why trust it" },
      { href: "#build", label: "What you build" },
      { href: "#connect", label: "Connect" },
      { href: "#tools", label: "What it does" },
      { href: "#new", label: "What's new" },
      { href: "#faq", label: "FAQ" },
    ],
  },
};

// The "What's new" timeline is loaded from changelog.json, which the build
// generates from CHANGELOG.md + CHANGELOG.vi.md (scripts/gen-changelog.mjs) and
// copy-assets mirrors next to this module in dist/. Falls back to an empty list
// (section hidden) if absent.
type ChangelogEntry = {
  v: string;
  d: string;
  type?: string;
  en: string;
  vi: string;
};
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
// English Keep-a-Changelog section names → short Vietnamese tags (en uses the raw name).
const CL_TYPE_VI: Record<string, string> = {
  Added: "Thêm mới",
  Changed: "Cải tiến",
  Fixed: "Sửa lỗi",
  Removed: "Gỡ bỏ",
  Deprecated: "Ngừng dùng",
  Security: "Bảo mật",
  Internal: "Nội bộ",
};
function clTag(type: string | undefined, lang: Lang): string {
  if (!type) return "";
  const label = lang === "vi" ? (CL_TYPE_VI[type] ?? "") : type;
  return label ? ` <span class="cl-tag">${label}</span>` : "";
}

export function guideHtml(origin: string, lang: Lang = "vi"): string {
  const L = normalizeLang(lang);
  const t = T[L];
  const m = META[L];
  const faq = FAQ[L];
  const endpoint = `${origin}/mcp`;
  const ogImage = `${origin}/og.svg`;
  const otherLang: Lang = L === "vi" ? "en" : "vi";
  const otherHref = otherLang === "en" ? "?lang=en" : "?lang=vi";
  const canonical = `${origin}/${L === "en" ? "?lang=en" : ""}`;
  const selfPath = L === "en" ? "?lang=en" : "/";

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
<meta name="theme-color" content="#108B67">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="vi" href="${origin}/">
<link rel="alternate" hreflang="en" href="${origin}/?lang=en">
<link rel="alternate" hreflang="x-default" href="${origin}/">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WebCake Storefront MCP">
<meta property="og:title" content="${m.title}">
<meta property="og:description" content="${m.desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/svg+xml">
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
  :root{--g:#108B67;--g7:#0c6f52;--ink:#13211c;--mut:#5a6b64;--bg:#f6faf8;--bg2:#e9f2ec;--card:#ffffff;
    --line:rgba(16,48,38,.10);--shadow:0 1px 2px rgba(16,48,38,.05),0 6px 20px -12px rgba(16,48,38,.18);--code:#0c1a15;
    --ic-fg:#0c6f52;--btn-hover:#0c6f52;--navbg:rgba(246,250,248,.82)}
  @media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--ink:#eaf1ee;--mut:#9fb0a9;--bg:#0d1714;--bg2:#091310;--card:#161f1b;
    --line:rgba(255,255,255,.09);--shadow:0 1px 2px rgba(0,0,0,.35),0 12px 34px -16px rgba(0,0,0,.6);--code:#0b120f;--g:#16a37c;--g7:#6fe6c0;--ic-fg:#8aecc9;--btn-hover:#1cba8d;--navbg:rgba(13,23,20,.82)}}
  :root[data-theme="dark"]{--ink:#eaf1ee;--mut:#9fb0a9;--bg:#0d1714;--bg2:#091310;--card:#161f1b;
    --line:rgba(255,255,255,.09);--shadow:0 1px 2px rgba(0,0,0,.35),0 12px 34px -16px rgba(0,0,0,.6);--code:#0b120f;--g:#16a37c;--g7:#6fe6c0;--ic-fg:#8aecc9;--btn-hover:#1cba8d;--navbg:rgba(13,23,20,.82)}
  *{box-sizing:border-box}
  html{scroll-behavior:auto}
  html.smooth{scroll-behavior:smooth}
  body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);
    background:linear-gradient(180deg,var(--bg) 0%,var(--bg2) 100%);background-attachment:fixed;
    min-height:100vh;line-height:1.62;overflow-x:hidden}
  /* layered "aurora" mesh of soft teal glows */
  body::before{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;
    background:
      radial-gradient(58% 46% at 50% -8%,rgba(16,139,103,.12),transparent 70%),
      radial-gradient(40% 38% at 100% 4%,rgba(20,168,124,.09),transparent 70%),
      radial-gradient(46% 46% at 0% 100%,rgba(16,139,103,.08),transparent 70%)}
  /* faint grid texture, masked so it only whispers near the top */
  body::after{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;opacity:.55;
    background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);
    background-size:46px 46px;
    -webkit-mask:radial-gradient(120% 70% at 50% 0%,#000 0%,transparent 62%);
    mask:radial-gradient(120% 70% at 50% 0%,#000 0%,transparent 62%)}
  .blobs{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
  .blobs b{position:absolute;border-radius:50%;filter:blur(100px);opacity:.13;will-change:transform}
  .blobs b:nth-child(1){width:560px;height:560px;right:-160px;top:-180px;background:radial-gradient(circle,#108B67,transparent 70%);animation:drift1 40s ease-in-out infinite}
  .blobs b:nth-child(2){width:440px;height:440px;left:-160px;bottom:-160px;background:radial-gradient(circle,#14a87c,transparent 70%);animation:drift2 48s ease-in-out infinite}
  .blobs b:nth-child(3){width:380px;height:380px;left:46%;top:34%;background:radial-gradient(circle,#3fcf9e,transparent 70%);opacity:.08;animation:drift1 56s ease-in-out infinite}
  @keyframes drift1{50%{transform:translate(-50px,60px)}}
  @keyframes drift2{50%{transform:translate(40px,-50px)}}
  .wrap{max-width:900px;margin:0 auto;padding:48px 20px 72px}
  a{color:inherit}
  .i{width:1.1em;height:1.1em;flex:0 0 auto;vertical-align:-.15em}
  .glass{background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);
    transition:box-shadow .2s ease,border-color .2s ease}
  header{display:flex;align-items:center;gap:14px;margin-bottom:14px}
  header .logo{width:50px;height:50px;border-radius:14px;overflow:hidden;flex:0 0 auto;
    box-shadow:0 6px 16px -4px rgba(16,139,103,.4)}
  header .logo svg{width:100%;height:100%;display:block}
  .hgrow{flex:1 1 auto;min-width:0}
  .controls{margin-left:auto;flex:0 0 auto;display:flex;align-items:center;gap:8px}
  .langsw{font-size:.82rem;font-weight:700;color:var(--g7);text-decoration:none;white-space:nowrap;
    border:1px solid var(--line);background:var(--card);padding:7px 12px;border-radius:999px;display:inline-flex;align-items:center;gap:6px}
  .langsw:hover{border-color:var(--g)}
  .iconbtn{width:36px;height:36px;flex:0 0 auto;display:grid;place-items:center;cursor:pointer;color:var(--g7);
    border:1px solid var(--line);background:var(--card);border-radius:10px;transition:border-color .15s ease,color .15s ease}
  .iconbtn:hover{border-color:var(--g)}
  .iconbtn svg{width:17px;height:17px}
  h1{font-size:1.78rem;margin:0;font-weight:800;letter-spacing:-.02em}
  .sub{color:var(--mut);margin:3px 0 0;font-size:.98rem}
  .lead{font-size:1.16rem;margin:20px 0 18px;max-width:60ch}
  .lead b{color:var(--ink)}
  .grad{background:linear-gradient(95deg,#108B67,#14a87c 60%,#3fcf9e);-webkit-background-clip:text;background-clip:text;color:transparent;
    background-size:200% auto;animation:shim 7s linear infinite}
  @keyframes shim{to{background-position:200% center}}
  .pill{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;font-size:.82rem;font-weight:600;
    color:var(--g7);background:rgba(16,139,103,.10);border:1px solid var(--line)}
  .dot{width:8px;height:8px;border-radius:50%;background:var(--g);box-shadow:0 0 0 0 rgba(16,139,103,.5);animation:pulse 2s infinite}
  @keyframes pulse{70%{box-shadow:0 0 0 7px rgba(16,139,103,0)}100%{box-shadow:0 0 0 0 rgba(16,139,103,0)}}
  h2{font-size:1.32rem;margin:46px 0 16px;font-weight:800;letter-spacing:-.01em;scroll-margin-top:72px}
  .ic{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:0 0 auto;color:var(--ic-fg);
    background:rgba(16,139,103,.11);border:1px solid var(--line);transition:transform .2s ease}
  .ic .i{width:22px;height:22px}
  .grid{display:grid;gap:16px;grid-template-columns:1fr 1fr}
  .grid-3{display:grid;gap:16px;grid-template-columns:1fr 1fr 1fr}
  @media(max-width:720px){.grid,.grid-3{grid-template-columns:1fr}}
  .card{padding:22px}
  .card .ic{margin-bottom:14px}
  .card h3{margin:0 0 6px;font-size:1.04rem}
  .card p{color:var(--mut);font-size:.93rem;margin:0}
  .tag{display:inline-flex;align-items:center;gap:9px;font-size:.82rem;font-weight:800;color:var(--g7);
    text-transform:uppercase;letter-spacing:.04em;flex-wrap:wrap}
  .tag .ic{width:30px;height:30px;border-radius:9px}
  .tag .ic .i{width:16px;height:16px}
  pre{margin:0;background:var(--code);color:#e7efe9;border-radius:11px;padding:12px 14px;overflow-x:auto;
    border:1px solid rgba(255,255,255,.06);font:600 .82rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
  .codewrap{position:relative}
  .codewrap pre{padding-right:46px}
  .copy{position:absolute;top:8px;right:8px;width:30px;height:30px;display:grid;place-items:center;cursor:pointer;
    border:1px solid rgba(255,255,255,.15);border-radius:8px;background:rgba(255,255,255,.06);color:#cdd8d2;
    transition:background .15s ease,color .15s ease,border-color .15s ease}
  .copy:hover{background:rgba(255,255,255,.13);color:#fff}
  .copy svg{width:15px;height:15px}
  .copy.done{color:#5fe0b3;border-color:rgba(95,224,179,.55)}
  .feat{list-style:none;padding:0;margin:0;display:grid;gap:12px}
  .feat li{display:flex;gap:13px;align-items:center;font-size:.97rem;padding:13px 16px}
  .feat li b{color:var(--ink)}
  .cta-row{display:flex;gap:12px;flex-wrap:wrap;margin:22px 0 6px}
  .flow-cap{color:var(--mut);font-size:.9rem;margin:2px 2px 0;max-width:68ch}
  .btn{display:inline-flex;align-items:center;gap:9px;padding:11px 19px;border-radius:11px;cursor:pointer;
    background:var(--g);color:#fff;text-decoration:none;font-weight:700;font-size:.93rem;
    box-shadow:0 4px 12px -4px rgba(16,139,103,.5);transition:transform .15s ease,background .15s ease}
  .btn .i{width:18px;height:18px}
  .btn:hover{transform:translateY(-1px);background:var(--btn-hover)}
  .btn.ghost{background:var(--card);color:var(--ink);border:1px solid var(--line);box-shadow:none}
  .btn.ghost:hover{border-color:var(--g);background:var(--card)}
  .nav{position:sticky;top:0;z-index:60;display:flex;gap:6px;align-items:center;overflow-x:auto;
    margin:18px -20px 6px;padding:9px 20px;background:var(--navbg);border-bottom:1px solid var(--line);
    backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);scrollbar-width:none}
  .nav::-webkit-scrollbar{display:none}
  .nav a{flex:0 0 auto;font-size:.84rem;font-weight:600;color:var(--mut);text-decoration:none;
    padding:7px 13px;border-radius:999px;white-space:nowrap;transition:color .15s ease,background .15s ease}
  .nav a:hover{color:var(--g7);background:rgba(16,139,103,.10)}
  .nav a.active{color:var(--g7);background:rgba(16,139,103,.13)}
  .uses{display:grid;gap:14px;grid-template-columns:1fr 1fr;padding:0;margin:0;list-style:none}
  @media(max-width:640px){.uses{grid-template-columns:1fr}}
  .uses li{display:flex;gap:13px;padding:16px 18px;align-items:flex-start;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
  .uses li:hover{transform:translateY(-3px);border-color:rgba(16,139,103,.4);box-shadow:0 10px 26px -14px rgba(16,14,40,.4)}
  .uses b{display:block;font-size:.96rem;margin-bottom:2px}
  .uses span{color:var(--mut);font-size:.88rem}
  .card{transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
  .card:hover{transform:translateY(-3px);box-shadow:0 10px 26px -14px rgba(16,14,40,.4)}
  .card:hover,.method:hover{border-color:rgba(16,139,103,.32)}
  .method{margin-bottom:16px;padding:24px}
  .method>.tag{margin-bottom:4px}
  .msub{color:var(--mut);font-size:.92rem;margin:.5rem 0 1.2rem}
  .steps{list-style:none;margin:0;padding:0;display:grid;gap:18px;position:relative}
  .steps li{display:flex;gap:14px;align-items:flex-start;position:relative}
  .steps li:not(:last-child)::after{content:"";position:absolute;left:13px;top:30px;bottom:-18px;width:2px;background:var(--line)}
  .steps .n{flex:0 0 auto;width:28px;height:28px;border-radius:50%;color:var(--ic-fg);
    background:rgba(16,139,103,.12);border:1px solid var(--line);
    font:800 .85rem/1 system-ui;display:flex;align-items:center;justify-content:center}
  .steps .body{flex:1;min-width:0;font-size:.95rem}
  .steps .body pre{margin-top:9px}
  .steps .body .btn{display:flex;width:fit-content;margin-top:10px}
  code.inl{background:rgba(16,139,103,.13);color:var(--g7);padding:1px 6px;border-radius:6px;font-size:.85em;font-weight:600;
    overflow-wrap:anywhere;word-break:break-word}
  .note{font-size:.86rem;color:var(--mut);margin-top:10px}
  .note + pre,.note + .codewrap{margin-top:9px}
  .tip{margin-top:16px;background:rgba(16,139,103,.06);border:1px solid var(--line);border-radius:12px;padding:13px 15px}
  .tip .note{margin:0}
  details{padding:2px 18px;margin-bottom:11px}
  details summary{cursor:pointer;font-weight:600;padding:15px 0;list-style:none;display:flex;align-items:center;gap:10px}
  details summary::-webkit-details-marker{display:none}
  details summary::after{content:"";margin-left:auto;width:9px;height:9px;border-right:2.5px solid var(--g7);
    border-bottom:2.5px solid var(--g7);transform:rotate(45deg);transition:transform .25s ease}
  details[open] summary::after{transform:rotate(-135deg)}
  details p{color:var(--mut);font-size:.92rem;margin:0 0 16px;padding-left:0}
  .star{margin-top:48px;text-align:center;padding:38px 24px;overflow:hidden;position:relative}
  .star::before{content:"";position:absolute;inset:-40% 0 auto;height:70%;
    background:radial-gradient(closest-side,rgba(16,139,103,.10),transparent);pointer-events:none}
  .star h2{margin:0 0 6px;position:relative;display:inline-flex;align-items:center;gap:9px;justify-content:center}
  .star h2 .i{color:var(--g7)}
  .star p{color:var(--mut);max-width:48ch;margin:0 auto 18px;position:relative}
  .star .btn{position:relative}
  footer{margin-top:42px;padding:20px 22px;color:var(--mut);font-size:.86rem;
    display:flex;gap:18px;flex-wrap:wrap;align-items:center}
  footer a{color:var(--g7);font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
  footer a:hover{text-decoration:underline}
  .cl-wrap{padding:24px 26px 12px}
  .cl{position:relative;margin:0;padding:0 0 0 24px;list-style:none}
  .cl::before{content:"";position:absolute;left:6px;top:8px;bottom:14px;width:2px;
    background:linear-gradient(var(--g),rgba(16,139,103,.08))}
  .cl li{position:relative;padding:0 0 18px}
  .cl li:last-child{padding-bottom:0}
  .cl li::before{content:"";position:absolute;left:-24px;top:4px;width:12px;height:12px;border-radius:50%;
    background:var(--card);border:2.5px solid var(--g);box-sizing:border-box}
  .cl li.is-new::before{box-shadow:0 0 0 0 rgba(16,139,103,.5);animation:ring 2s infinite}
  @keyframes ring{70%{box-shadow:0 0 0 8px rgba(16,139,103,0)}100%{box-shadow:0 0 0 0 rgba(16,139,103,0)}}
  .cl .v{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:.97rem;flex-wrap:wrap}
  .cl-tag{font-size:.68rem;font-weight:700;color:var(--g7);background:rgba(16,139,103,.12);
    border:1px solid var(--line);padding:1px 8px;border-radius:999px;margin-left:8px}
  .cl .date{color:var(--mut);font-size:.79rem;margin-left:8px;font-weight:500}
  .cl .t{color:var(--mut);font-size:.91rem;margin:3px 0 0;max-width:62ch}
  .new{font-size:.64rem;font-weight:800;letter-spacing:.06em;color:#fff;background:var(--g);
    padding:2px 7px;border-radius:999px;animation:blink 1.8s ease-in-out infinite}
  @keyframes blink{50%{opacity:.55}}
  .cl-more{display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:.86rem;font-weight:600;color:var(--g7);text-decoration:none}
  .cl-more:hover{gap:9px}
  @media(max-width:640px){
    .wrap{padding:30px 15px 56px}
    header{flex-wrap:wrap;gap:12px}
    .hgrow{order:2;flex:1 1 100%}
    h1{font-size:1.4rem}
    h2{font-size:1.2rem;margin:34px 0 14px}
    .lead{font-size:1.05rem}
    .method{padding:18px 15px}
    .card{padding:18px}
    .tip{padding:11px 12px}
    .cl-wrap{padding:18px 16px 10px}
    .langsw{padding:6px 10px}
    .uses li,.feat li{padding:14px}
  }
  @media(prefers-reduced-motion:no-preference){
    .js .reveal{opacity:0;transform:translateY(24px);
      transition:opacity .6s ease,transform .6s cubic-bezier(.2,.7,.2,1)}
    .js .reveal.in{opacity:1;transform:none}
    .hero-in{animation:rise2 .8s cubic-bezier(.2,.7,.2,1) both}
    @keyframes rise2{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
  }
${GLASS_CSS}
  /* ── Readability layer (WCAG 2.2 AAA where practical). Comes after GLASS_CSS so it wins.
     Text sits on solid surfaces; the bright brand green #108B67 is decoration only. Ratios are listed in the PR description. */
  :root{--g7:#065440;--ic-fg:#065440;--mut:#33413a;--btn-a:#065a43;--btn-b:#054d39;--on-g:#fff;--focus:#0b4fd6;
    --glass:#ffffff;--glass-strong:#ffffff;--card:#ffffff;--tabline:#33413a}
  @media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--g7:#6fe6c0;--ic-fg:#6fe6c0;--mut:#bccbc3;--btn-a:#6fe6c0;--btn-b:#56d9b0;--on-g:#04241a;--focus:#ffd86b;
    --glass:#111915;--glass-strong:#111915;--card:#111915;--tabline:#9fb0a9}}
  :root[data-theme="dark"]{--g7:#6fe6c0;--ic-fg:#6fe6c0;--mut:#bccbc3;--btn-a:#6fe6c0;--btn-b:#56d9b0;--on-g:#04241a;--focus:#ffd86b;
    --glass:#111915;--glass-strong:#111915;--card:#111915;--tabline:#9fb0a9}
  :root:not([data-theme="dark"]) .blobs b{opacity:.12}
  @media(prefers-color-scheme:dark){:root[data-theme="light"] .blobs b{opacity:.12}:root:not([data-theme="light"]) .blobs b{opacity:.26}}
  :root:not([data-theme="dark"]) .blobs b:nth-child(3){opacity:.08}
  body{font-size:17px;line-height:1.6}
  .card p,.uses span,.msub,.note,details p,.cl .t,.flow-cap,.sc-dw p,.feat li,.steps li,.trouble li,.sub,.lead{font-size:1.0625rem;line-height:1.6}
  .sub{font-size:1.0625rem}.lead{font-size:1.2rem}
  .msub,.note,details p,.flow-cap,.steps li,.trouble li,.lead,.cl .t,.star p{max-width:68ch}
  h2{font-size:1.6rem;margin-top:56px}
  .grad{background:none;color:var(--ink);-webkit-text-fill-color:currentColor;animation:none;
    text-decoration:underline 4px var(--g);text-underline-offset:6px;text-decoration-skip-ink:none}
  .pill{background:var(--card);color:var(--g7)}
  a:not(.btn):not(.langsw):not(.skip):not(.nav a){text-decoration:underline;text-underline-offset:3px}
  .nav a{text-decoration:none}
  .nav a.active{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}
  /* Focus: one 3px ring, the same everywhere, never only a colour change. */
  :focus-visible,.btn:focus-visible,.langsw:focus-visible,.iconbtn:focus-visible,.nav a:focus-visible,.sc-step:focus-visible,.sc-ctl:focus-visible,.copy:focus-visible{
    outline:3px solid var(--focus);outline-offset:3px;border-radius:10px}
  main:focus{outline:none}
  /* Targets ≥ 44 × 44 px. */
  .btn,.langsw,.nav a,.sc-ctl,footer a,.cl-more,details summary,.pick label{min-height:44px}
  .nav a,.langsw,footer a,.cl-more{display:inline-flex;align-items:center}
  footer a{min-width:44px;justify-content:center}
  .iconbtn{width:44px;height:44px}
  .copy{width:44px;height:44px;top:6px;right:6px}
  .codewrap pre{padding-right:58px;min-height:56px;white-space:pre-wrap;overflow-wrap:anywhere}
  .btn:hover{filter:none;text-decoration:underline}
  .sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
  .skip{position:absolute;left:12px;top:-100px;z-index:100;padding:12px 18px;border-radius:10px;background:var(--btn-a);color:var(--on-g);font-weight:700;text-decoration:none}
  .skip:focus{top:12px}
  /* Connect: "Which app do you use?" — radios + :has(), no JS. Without :has() every panel shows. */
  .pick{border:0;margin:0 0 18px;padding:0;display:flex;flex-wrap:wrap;gap:10px}
  .pick legend{font-weight:800;font-size:1.15rem;margin-bottom:12px;padding:0}
  .pick label{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;cursor:pointer;font-weight:700;
    background:var(--card);color:var(--ink);border:2px solid var(--tabline)}
  .pick input:checked+label{background:var(--btn-a);color:var(--on-g);border-color:var(--btn-a)}
  .pick input:checked+label::before{content:"✓";font-weight:900}
  .pick input:focus-visible+label{outline:3px solid var(--focus);outline-offset:3px}
  @supports selector(:has(*)){
    .apps .panel{display:none}
    .apps:has(#app-claude:checked) #p-claude,.apps:has(#app-chatgpt:checked) #p-chatgpt,.apps:has(#app-gemini:checked) #p-gemini,.apps:has(#app-code:checked) #p-code,
    .apps:has(#app-editor:checked) #p-editor,.apps:has(#app-other:checked) #p-other{display:block}
  }
  .method h3{margin:0 0 4px;font-size:1.3rem}
  .method .msub{margin:.3rem 0 1.4rem}
  .steps{counter-reset:st;gap:26px}
  .steps>li{counter-increment:st;display:block;position:relative;padding-left:64px;min-height:48px}
  .steps>li::before{content:counter(st);position:absolute;left:0;top:-2px;width:46px;height:46px;border-radius:50%;
    display:grid;place-items:center;font:800 1.3rem/1 system-ui,sans-serif;background:var(--btn-a);color:var(--on-g)}
  .steps>li:not(:last-child)::after{left:22px;top:52px;bottom:-22px;width:3px}
  .steps .act pre,.steps .act .urlbox{margin-top:12px}
  .steps .see{margin:8px 0 0;color:var(--mut)}
  .steps .see b{color:var(--ink)}
  .urlbox{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px;border-radius:14px;border:2px solid var(--tabline);background:var(--card);margin-bottom:6px}
  .urlbox .url{flex:1 1 260px;font:700 1.05rem/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ink);overflow-wrap:anywhere;user-select:all}
  .copyurl{font-size:1.05rem;padding:12px 22px}
  html:not(.js) .copyurl{display:none}
  .callout{margin:0 0 2rem;padding:14px 16px;border-radius:12px;border:2px solid var(--tabline);border-left-width:8px;background:var(--card);max-width:68ch}
  .foot{margin-top:22px}.foot pre{margin-top:10px}
  .trouble{margin:8px 0 0;padding-left:1.3em;display:grid;gap:8px}
  .adv{padding:4px 24px 20px}
  .adv summary{font-size:1.1rem}
  .adv .steps{margin-top:8px}
  .tag,.cl-tag,.cl .date,.sc-tag small{font-size:.9rem}
  @media(prefers-reduced-motion:reduce){
    *,*::before,*::after{animation:none!important;transition:none!important}
    html.smooth{scroll-behavior:auto}
    .blobs{display:none}
  }
</style></head>
<body data-copied="${t.copied}">
<a class="skip" href="#main">${t.skip}</a>
<div class="blobs" aria-hidden="true"><b></b><b></b><b></b></div>
<div class="wrap">

  <header class="hero-in">
    <span class="logo">${ICON_SVG}</span>
    <div class="hgrow">
      <h1>WebCake Storefront MCP</h1>
      <p class="sub">${t.sub}</p>
    </div>
    <div class="controls">
      <button class="iconbtn" id="theme" type="button" aria-label="${L === "vi" ? "Đổi giao diện sáng / tối" : "Switch light / dark theme"}">${icon("moon")}</button>
      <a class="langsw" href="${otherHref}" hreflang="${otherLang}" rel="alternate">${icon("globe")} ${t.switchLabel}</a>
    </div>
  </header>

  <main id="main" tabindex="-1">
  <p class="hero-in" style="display:flex;gap:9px;flex-wrap:wrap"><span class="pill"><span class="dot"></span> ${t.running}</span><span class="pill">WebCake · StoreCake</span>${
    CHANGELOG[0] ? `<span class="pill">v${CHANGELOG[0].v}</span>` : ""
  }</p>

  <p class="lead hero-in">${t.leadPre}<b class="grad">${t.leadGrad}</b>${t.leadPost}</p>

  <div class="cta-row hero-in">
    <a class="btn" href="#connect">${icon("rocket")} ${t.ctaStart}</a>
    <a class="btn ghost" href="${GITHUB_URL}">${icon("star")} ${t.ctaStar}</a>
  </div>

  <nav class="nav" aria-label="${L === "en" ? "Sections" : "Mục lục"}">
    ${t.nav.map((n) => `<a href="${n.href}">${n.label}</a>`).join("\n    ")}
  </nav>

  <h2 id="flow" class="reveal">${t.flowH2}</h2>
  ${sceneHtml(L)}

  <h2 id="how" class="reveal">${t.howH2}</h2>
  <div class="grid">
    ${t.how
      .map(
        (h) =>
          `<div class="glass card reveal">${tile(h.icon)}<h3>${h.t}</h3><p>${h.d}</p></div>`,
      )
      .join("\n    ")}
  </div>

  <h2 id="build" class="reveal">${t.buildH2}</h2>
  <ul class="uses">
    ${t.uses
      .map(
        (u) =>
          `<li class="glass reveal">${tile(u.icon)}<div><b>${u.t}</b><span>${u.e}</span></div></li>`,
      )
      .join("\n    ")}
  </ul>

  <h2 id="connect" class="reveal">${t.connectH2}</h2>
  <div id="guide-video">${guideVideoHtml(lang)}</div>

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

  <details class="glass method adv">
    <summary>${t.advSum}</summary>
    ${steps(t.advSteps)}
    <p class="note">${L === "vi" ? "Dành cho lập trình viên — danh sách đầy đủ các công cụ:" : "For developers — the full list of tools:"}</p>
      <pre>${L === "vi" ? "40 tool, mỗi nhóm chọn việc bằng action: page · page_element · page_draft · compose · builder_ref · global_source · global_section · site_code · theme · product · product_category · promotion · order · blog · collection · cms_function · app · validate_page · build_page · publish_site · upload_images · get_current_context · switch_site · … + api_find / api_get / api_call cho 775 route backend" : "40 tools, each family picks the operation by action: page · page_element · page_draft · compose · builder_ref · global_source · global_section · site_code · theme · product · product_category · promotion · order · blog · collection · cms_function · app · validate_page · build_page · publish_site · upload_images · get_current_context · switch_site · … + api_find / api_get / api_call over 775 backend routes"}</pre>
  </details>

  <h2 id="tools" class="reveal">${t.toolsH2}</h2>
  <p class="flow-cap reveal" style="margin-bottom:16px">${t.toolsSub}</p>
  <div class="grid-3">
    ${t.toolGroups
      .map(
        (g) =>
          `<div class="glass card reveal">${tile(g.icon)}<h3>${g.t}</h3><p>${g.d}</p></div>`,
      )
      .join("\n    ")}
  </div>

  <h2 class="reveal">${t.promptH2}</h2>
  <p class="flow-cap reveal" style="margin-bottom:12px">${t.promptSub}</p>
  <ul class="feat">
    <li class="glass reveal">${tile("wand")} <span><pre style="background:transparent;color:inherit;border:none;padding:0;font-size:.88rem;white-space:pre-wrap">${t.promptEx}</pre></span></li>
  </ul>

  ${
    CHANGELOG.length
      ? `<h2 id="new" class="reveal">${t.newH2}</h2>
  <div class="glass cl-wrap reveal">
    <ul class="cl">
      ${CHANGELOG.map(
        (c, i) =>
          `<li class="${i === 0 ? "is-new" : ""}"><span class="v">v${c.v}${
            i === 0 ? ` <span class="new">${t.newBadge}</span>` : ""
          }${clTag(c.type, L)}<span class="date">${c.d}</span></span><p class="t">${L === "en" ? c.en : c.vi}</p></li>`,
      ).join("\n      ")}
    </ul>
    <a class="cl-more" href="${GITHUB_URL}/blob/main/${L === "en" ? "CHANGELOG.md" : "CHANGELOG.vi.md"}">${t.clMore} ${icon("arrow")}</a>
  </div>`
      : ""
  }

  <h2 id="faq" class="reveal">${t.faqH2}</h2>
  ${faq.map((f) => `<details class="glass reveal"><summary>${f.q}</summary><p>${f.a}</p></details>`).join("\n  ")}

  <div class="glass star reveal">
    <h2>${icon("star")} ${t.starH2}</h2>
    <p>${t.starP}</p>
    <a class="btn" href="${GITHUB_URL}">${icon("github")} ${t.starBtn}</a>
  </div>

  </main>

  <footer class="glass">
    <span>Endpoint: <code class="inl">${endpoint}</code></span>
    <a href="${DOCS_URL}">${icon("book")} ${t.footGuide}</a>
    <a href="${GITHUB_URL}">${icon("github")} GitHub</a>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>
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

  var reveals=[].slice.call(document.querySelectorAll('.reveal'));
  if(window.IntersectionObserver&&reveals.length){
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}});
    },{rootMargin:'0px 0px -8% 0px'});
    reveals.forEach(function(el){io.observe(el);});
  }else{
    reveals.forEach(function(el){el.classList.add('in');});
  }

  window.addEventListener('load',function(){requestAnimationFrame(function(){html.classList.add('smooth');});});

  var navLinks={};
  document.querySelectorAll('.nav a').forEach(function(a){navLinks[a.getAttribute('href').slice(1)]=a;});
  var spySecs=[].slice.call(document.querySelectorAll('h2[id]'));
  var spyTick=false;
  function spy(){
    spyTick=false;var cur=null;
    spySecs.forEach(function(s){if(s.getBoundingClientRect().top<=96)cur=s.id;});
    Object.keys(navLinks).forEach(function(id){navLinks[id].classList.toggle('active',id===cur);});
  }
  if(spySecs.length&&Object.keys(navLinks).length){
    window.addEventListener('scroll',function(){if(!spyTick){spyTick=true;requestAnimationFrame(spy);}},{passive:true});
    spy();
  }
})();
</script>
<script>${SCENE_JS}</script>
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
      <stop stop-color="#0f1714"/><stop offset="1" stop-color="#0c241c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0" cy="0" r="1" gradientTransform="translate(960 70) rotate(130) scale(620)" gradientUnits="userSpaceOnUse">
      <stop stop-color="#108B67" stop-opacity="0.40"/><stop offset="1" stop-color="#108B67" stop-opacity="0"/>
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
    <text x="100" y="74" fill="#5fe0b3" font-size="22" font-weight="600">Tạo website bán hàng chỉ bằng cách trò chuyện · Build your store just by chatting</text>
  </g>
  <text x="90" y="300" fill="#ffffff" font-size="64" font-weight="800" letter-spacing="-2">Bạn nói điều mình muốn —</text>
  <text x="90" y="380" fill="#ffffff" font-size="64" font-weight="800" letter-spacing="-2">AI dựng trang, kiểm tra,</text>
  <text x="90" y="460" fill="#108B67" font-size="64" font-weight="800" letter-spacing="-2">đăng lên là xong.</text>
  <text x="90" y="534" fill="#9fb0a9" font-size="28" font-weight="500">Không cần kéo-thả · Không cần biết lập trình · Luôn xem trước khi lưu</text>
  <g transform="translate(90 560)">
    <rect width="540" height="52" rx="12" fill="#108B67"/>
    <text x="270" y="34" fill="#ffffff" font-size="22" font-weight="700" text-anchor="middle">store.toolvn.io.vn</text>
  </g>
  <text x="1110" y="600" fill="#5a7269" font-size="22" font-weight="600" text-anchor="end">github.com/vuluu2k/webcake-storefront-mcp</text>
</svg>`;
}

/**
 * Favicon SVG — the branded "S" mark with yellow dot.
 * Served at /favicon.svg and /favicon.ico by http.ts.
 */
// Raster icon (192px, generated from ICON_SVG) — shared by /favicon.ico and serverInfo.icons.
export const ICON_PNG = readFileSync(new URL("./icon.png", import.meta.url));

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
