import { assertEquals } from "https://deno.land/std@0.81.0/testing/asserts.ts";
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

Deno.test("Domain anchors match the request hostname for blocks and exceptions", () => {
  for (const prefix of ["", "@@"]) {
    const rule = transformLine(prefix + "||br.app.link^$third-party");
    const matches = new RegExp(rule.trigger["url-filter"], "i");
    assertEquals(rule.action.type, prefix ? "ignore-previous-rules" : "block");
    assertEquals(rule.trigger["load-type"], ["third-party"]);
    for (
      const url of [
        "https://br.app.link",
        "https://one.two.br.app.link/promo",
        "http://br.app.link:8080/promo",
        "https://user:pass@br.app.link/promo",
      ]
    ) assertEquals(matches.test(url), true, url);
    for (
      const url of [
        "https://cdn.example.test/images/br.app.link/promo",
        "https://otherbr.app.link/promo",
        "https://br.app.link.example/promo",
        "https://example.test/?next=br.app.link/promo",
        "https://br.app.link:pass@example.test/promo",
      ]
    ) assertEquals(matches.test(url), false, url);
  }
});

Deno.test("Host wildcards stop at the authority and path wildcards still cross slashes", () => {
  const rule = transformLine("||kayak.*/privacy/*/banner$~third-party");
  const matches = new RegExp(rule.trigger["url-filter"]);
  assertEquals(rule.trigger["load-type"], ["first-party"]);
  assertEquals(
    matches.test("https://www.kayak.co.uk/privacy/a/b/banner"),
    true,
  );
  assertEquals(
    matches.test("https://kayak.test/unrelated/privacy/a/banner"),
    false,
  );
  assertEquals(
    matches.test("https://other.test/?q=kayak.com/privacy/a/banner"),
    false,
  );
  assertEquals(
    new RegExp(transformLine("/privacy/*/banner").trigger["url-filter"])
      .test("https://other.test/pages/privacy/a/b/banner"),
    true,
  );
});

Deno.test("A domain exception leaves unrelated requests and cosmetic rules active", () => {
  const rules = convert("/promo$script\n##.notice", "@@||br.app.link^$script");
  const actions = (url) =>
    rules.filter((rule) => new RegExp(rule.trigger["url-filter"]).test(url))
      .map((rule) => rule.action.type);
  assertEquals(actions("https://br.app.link/promo"), [
    "block",
    "ignore-previous-rules",
    "css-display-none",
  ]);
  assertEquals(actions("https://cdn.example.test/br.app.link/promo"), [
    "block",
    "css-display-none",
  ]);
});

Deno.test("Network exceptions cover their whole list and respect later overrides", () => {
  const rules = convert("/banner", "@@||br.app.link^$script\n/promo", "/later");
  assertEquals(rules.map((rule) => rule.action.type), [
    "block",
    "block",
    "ignore-previous-rules",
    "block",
  ]);
  assertEquals(rules[2].trigger["resource-type"], ["script"]);
});

function matchingRule(filter, url) {
  const { action, trigger: { "url-filter": pattern, ...trigger } } =
    transformLine(filter);
  assertEquals(new RegExp(pattern).test(url), true, url);
  return { action, trigger };
}

Deno.test("Block filter allows multiple options with domain exempts", () => {
  assertEquals(
    matchingRule(
      "||ws.audioscrobbler.com^$third-party,domain=~last.fm|~lastfm.de|~lastfm.ru",
      "https://ws.audioscrobbler.com/info",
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
      },
    },
  );
});

Deno.test("Block filter with ^ in the middle of the pattern", () => {
  assertEquals(
    matchingRule(
      "||thscore.co^*/backTop.",
      "https://sub.thscore.co/a/backTop.js",
    ),
    {
      action: {
        type: "block",
      },
      trigger: {},
    },
  );
});

Deno.test("A separator inside a host-anchored filter cannot match credentials", () => {
  const pattern =
    transformLine("||thscore.co^*/backTop.").trigger["url-filter"];
  const matches = new RegExp(pattern);
  assertEquals(matches.test("https://thscore.co:8080/a/backTop.js"), true);
  assertEquals(
    matches.test("https://thscore.co:pass@example.test/a/backTop.js"),
    false,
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
  assertEquals(
    matchingRule(
      "@@||consent.truste.com^$domain=economist.com",
      "https://consent.truste.com/",
    ),
    {
      action: {
        type: "ignore-previous-rules",
      },
      trigger: {
        "if-domain": [
          "*economist.com",
        ],
      },
    },
  );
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
  assertEquals(
    matchingRule("||aimtell.com$third-party", "https://aimtell.com/"),
    {
      action: {
        type: "block",
      },
      trigger: {
        "load-type": [
          "third-party",
        ],
      },
    },
  );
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
    matchingRule(
      "||privacy-mgmt.com^$third-party,domain=~11freunde.de",
      "https://cdn.privacy-mgmt.com/",
    ),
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

  assertEquals(
    matchingRule(
      "@@||allestörungen.ch^$generichide",
      "https://xn--allestrungen-9ib.ch/",
    ),
    {
      action: {
        type: "ignore-previous-rules",
      },
      trigger: {},
    },
  );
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
