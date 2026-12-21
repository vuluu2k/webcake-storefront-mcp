// The marketing page must describe the current install: two connect methods and the feature grid.
import { test } from "node:test";
import assert from "node:assert/strict";
import { landingHtml } from "../dist/web-guide.js";

for (const lang of ["vi", "en"]) {
  const html = landingHtml("https://example.test", lang);

  test(`${lang}: install steps say click Connect, with no environment or app picking`, () => {
    assert.match(html, lang === "vi" ? /Bấm “Kết nối”/ : /Click “Connect”/);
    assert.doesNotMatch(html, /Follow the prompts|Làm theo hướng dẫn hiện ra|--env prod/);
  });

  test(`${lang}: two connect methods (link first, checked without JS) and the 2x2 feature grid`, () => {
    assert.match(html, /id="method-link" class="sr-only" checked/);
    assert.match(html, /id="method-npx"/);
    assert.ok(html.includes("npx -y webcake-storefront-mcp install"));
    assert.equal((html.match(/class="fcell"/g) || []).length, 4);
    assert.equal((html.match(/<svg class="fart"/g) || []).length, 4);
    assert.match(html, /href="#connect">(Cài ngay|Install now)</);
    assert.match(html, /id="how"/);
    assert.equal((html.match(/class="hnode"/g) || []).length, 4);
    assert.equal((html.match(/<ol class="hsteps">(<li>.*?<\/li>){5}<\/ol>/g) || []).length, 1);
    assert.match(html, /id="whatsnew"/);
    assert.ok(html.includes("<code>product_category</code>"));
    assert.doesNotMatch(html, /id="scene"/); // the 3D section was removed for the shorter page
  });
}
