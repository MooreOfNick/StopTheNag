import {
  assertArrayIncludes,
  assertEquals,
} from "https://deno.land/std@0.81.0/testing/asserts.ts";
import { convert, transformLine } from "./convert.js";

Deno.test("Hide by id", () => {
  assertEquals(transformLine("###gdpr"), {
    action: {
      selector: "#gdpr",
      type: "css-display-none",
    },
    trigger: {
      "url-filter": ".*",
    },
  });
});

Deno.test("Hide by class", () => {
  assertEquals(transformLine("##.cookie-consent"), {
    action: {
      selector: ".cookie-consent",
      type: "css-display-none",
    },
    trigger: {
      "url-filter": ".*",
    },
  });
});

Deno.test("Hide by id and domain", () => {
  assertEquals(transformLine("microsoft.com,office.com###uhfCookieAlert"), {
    action: {
      selector: "#uhfCookieAlert",
      type: "css-display-none",
    },
    trigger: {
      "if-domain": [
        "*microsoft.com",
        "*office.com",
      ],
      "url-filter": ".*",
    },
  });
});

Deno.test("Hide by html attribute", () => {
  assertEquals(transformLine('##div[class$="UpdatePanelCookie"]'), {
    action: {
      selector: 'div[class$="UpdatePanelCookie"]',
      type: "css-display-none",
    },
    trigger: {
      "url-filter": ".*",
    },
  });
});

Deno.test("Block filter escapes special characters", () => {
  assertEquals(transformLine("/wa_lib.js"), {
    action: {
      type: "block",
    },
    trigger: {
      "url-filter": "\\/wa_lib\\.js",
    },
  });
  assertEquals(transformLine("/we_use_cookies?"), {
    action: {
      type: "block",
    },
    trigger: {
      "url-filter": "\\/we_use_cookies\\?",
    },
  });
});

Deno.test("Block filter allows multiple options with domain exempts", () => {
  assertEquals(
    transformLine(
      "||ws.audioscrobbler.com^$third-party,domain=~last.fm|~lastfm.de|~lastfm.ru",
    ),
    {
      action: {
        type: "block",
      },
      trigger: {
        "unless-domain": [
          "*last.fm",
          "*lastfm.de",
          "*lastfm.ru",
        ],
        "load-type": [
          "third-party",
        ],
        "url-filter": "ws\\.audioscrobbler\\.com([?/].*)?$",
      },
    },
  );
});

Deno.test("Block filter with ^ in the middle of the pattern", () => {
  assertEquals(
    transformLine(
      "||thscore.co^*/backTop.",
    ),
    {
      action: {
        type: "block",
      },
      trigger: {
        "url-filter": "thscore\\.co[?/].*\\/backTop\\.",
      },
    },
  );
});

Deno.test("Block filter with wildcard", () => {
  assertEquals(transformLine("/v1/gdpr/*$domain=~11freunde.de"), {
    action: {
      type: "block",
    },
    trigger: {
      "unless-domain": [
        "*11freunde.de",
      ],
      "url-filter": "\\/v1\\/gdpr\\/.*",
    },
  });
});

Deno.test("Block filter exempt", () => {
  assertEquals(transformLine("@@||consent.truste.com^$domain=economist.com"), {
    action: {
      type: "ignore-previous-rules",
    },
    trigger: {
      "if-domain": [
        "*economist.com",
      ],
      "url-filter": "consent\\.truste\\.com([?/].*)?$",
    },
  });
  assertEquals(
    transformLine("@@/wp-content/*/1x1.trans.gif$image,~third-party"),
    {
      action: {
        type: "ignore-previous-rules",
      },
      trigger: {
        "load-type": [
          "first-party",
        ],
        "resource-type": [
          "image",
        ],
        "url-filter": "\\/wp\\-content\\/.*\\/1x1\\.trans\\.gif",
      },
    },
  );
});

Deno.test("Block filter for third party", () => {
  assertEquals(transformLine("||aimtell.com$third-party"), {
    action: {
      type: "block",
    },
    trigger: {
      "load-type": [
        "third-party",
      ],
      "url-filter": "aimtell\\.com",
    },
  });
});

Deno.test("Block filter for negative resource types", () => {
  assertEquals(transformLine("/arscode-ninja-popups/*$~stylesheet"), {
    action: {
      type: "block",
    },
    trigger: {
      "resource-type": [
        "document",
        "image",
        "script",
        "font",
        "raw",
        "svg-document",
        "media",
        "popup",
      ],
      "url-filter": "\\/arscode\\-ninja\\-popups\\/.*",
    },
  });

  assertEquals(
    transformLine("||privacy-mgmt.com^$third-party,domain=~11freunde.de"),
    {
      action: {
        type: "block",
      },
      trigger: {
        "load-type": [
          "third-party",
        ],
        "unless-domain": [
          "*11freunde.de",
        ],
        "url-filter": "privacy\\-mgmt\\.com([?/].*)?$",
      },
    },
  );
});

Deno.test("Block filter for raw resource types", () => {
  assertEquals(transformLine("lol$other"), {
    action: {
      type: "block",
    },
    trigger: {
      "resource-type": [
        "raw",
      ],
      "url-filter": "lol",
    },
  });
});

Deno.test("Converts IDNs to ASCII", () => {
  assertEquals(transformLine("bafög.de###privacy-note"), {
    action: {
      selector: "#privacy-note",
      type: "css-display-none",
    },
    trigger: {
      "if-domain": [
        "*xn--bafg-7qa.de",
      ],
      "url-filter": ".*",
    },
  });

  assertEquals(transformLine("@@||allestörungen.ch^$generichide"), {
    action: {
      type: "ignore-previous-rules",
    },
    trigger: {
      "url-filter": "xn\\-\\-allestrungen\\-9ib\\.ch([?/].*)?$",
    },
  });
});

const hide = (selector, trigger = {}) => ({
  trigger: { "url-filter": ".*", ...trigger },
  action: { type: "css-display-none", selector },
});

Deno.test("Element hiding exception only affects its own selector", () => {
  assertEquals(convert("##.a\n##.b\nexample.com#@#.a"), [
    hide(".a", { "unless-domain": ["*example.com"] }),
    hide(".b"),
  ]);
});

Deno.test("Element hiding exception narrows domain rules", () => {
  assertEquals(convert("one.com,two.com##.a\none.com#@#.a"), [
    hide(".a", { "if-domain": ["*two.com"] }),
  ]);
  assertEquals(convert("one.com##.a\none.com#@#.a"), []);
  assertEquals(convert("##.a\n#@#.a"), []);
});

Deno.test("Later lists override earlier exceptions", () => {
  assertEquals(convert("example.com#@#.a", "##.a"), [hide(".a")]);
});

Deno.test("Exception on a subdomain only cancels the rule it belongs to", () => {
  assertEquals(convert("##.b\nexample.com##.a\nshop.example.com#@#.a"), [
    hide(".a", { "if-domain": ["*example.com"] }),
    {
      trigger: { "url-filter": ".*", "if-domain": ["*shop.example.com"] },
      action: { type: "ignore-previous-rules" },
    },
    hide(".b"),
  ]);
});

Deno.test("Negated domains become unless-domain", () => {
  assertEquals(transformLine("~example.com##.a"), {
    ...hide(".a", { "unless-domain": ["*example.com"] }),
  });
});

Deno.test("Wildcard TLDs match on the page URL", () => {
  assertEquals(
    transformLine("google.*##.a"),
    hide(".a", {
      "if-top-url": [
        "^https?://([^/]+\\.)?google\\.([a-z][a-z][a-z]?\\.)?[a-z]+[:/]",
      ],
    }),
  );
});

Deno.test("Element hiding rules follow network exceptions", () => {
  assertEquals(
    convert("##.a\n@@||example.com^").map((rule) => rule.action.type),
    ["ignore-previous-rules", "css-display-none"],
  );
});

Deno.test("generichide exempts a site from generic element hiding only", () => {
  assertEquals(
    convert("##.a\nexample.com##.b\n@@||example.com^$generichide"),
    [
      hide(".a", { "unless-domain": ["*example.com"] }),
      hide(".b", { "if-domain": ["*example.com"] }),
    ],
  );
});
