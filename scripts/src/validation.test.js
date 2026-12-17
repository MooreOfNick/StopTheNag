import { assertEquals } from "https://deno.land/std@0.81.0/testing/asserts.ts";
import { hasUnsupportedExtendedSyntax } from "./validation.js";

Deno.test("Rejects AdGuard scriptlets and procedural filters", () => {
  for (
    const line of [
      "linkedin.com#%#//scriptlet('set-session-storage-item', 'a', '1')",
      "linkedin.com#$#.promo { display: none !important; }",
      '#$?#meta[name="apple-itunes-app"] { remove: true; }',
      "tumblr.com#?#div:has(> a)",
      "pinterest.*##.footer a:upward(.footerButtons)",
      'example.com$$script[tag-content="app"]',
      "[$path=/maps]google.com##.promo",
    ]
  ) {
    assertEquals(hasUnsupportedExtendedSyntax(line), true, line);
  }
});

Deno.test("Accepts plain element hiding and blocking rules", () => {
  for (
    const line of [
      "##amp-app-banner",
      'reddit.com##span[data-part="get-app-btn"]',
      "x.com##button:has(> img)",
      "||br.app.link^$third-party",
    ]
  ) {
    assertEquals(hasUnsupportedExtendedSyntax(line), false, line);
  }
});
