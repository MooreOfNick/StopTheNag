import punycode from "https://deno.land/x/punycode/punycode.js";
import { hasUnsupportedSelectors } from "./validation.js";

const COMMENT_PREFIX = "!";
const ELEMENT_HIDE_SEPARATOR = "##";
const ELEMENT_HIDE_EXCEPTION_SEPARATOR = "#@#";
const BLOCK_PREFIX = "||";
const EXCEPTION_PREFIX = "@@";
const OPTION_SEPARATOR = "$";
const RESOURCE_TYPES = [
  "document",
  "image",
  "style-sheet",
  "script",
  "font",
  "raw",
  "svg-document",
  "media",
  "popup",
];

// Unsupported
const ANCHOR = "|";
const EXTENDED_SELECTOR_SEPARATOR = "#?#";
const SNIPPET_SEPARATOR = "#$#";

const isRule = (line) =>
  Boolean(line) && !line.startsWith(COMMENT_PREFIX) &&
  !line.startsWith("[Adblock");
const isBlock = (line) => line.startsWith(BLOCK_PREFIX);
const isExactAddressBlock = (line) => line.startsWith(ANCHOR) && !isBlock(line);
const isException = (line) => line.startsWith(EXCEPTION_PREFIX);
const isElementHide = (line) => line.includes(ELEMENT_HIDE_SEPARATOR);
const isElementHideException = (line) =>
  line.includes(ELEMENT_HIDE_EXCEPTION_SEPARATOR);
const isExtendedSelector = (line) => line.includes(EXTENDED_SELECTOR_SEPARATOR);
const isSnippet = (line) => line.includes(SNIPPET_SEPARATOR);

const isDomainExemption = (domain) => domain[0] === "~";

const parseOptions = (options) =>
  (options || "")
    .split(",")
    .filter(Boolean)
    .map((option) => {
      if (option.includes("=")) {
        return option.split("=");
      }
      if (option.startsWith("~")) {
        return [option.substr(1), false];
      }
      return [option, true];
    });

const mapResourceType = (type) => {
  switch (type) {
    case "stylesheet":
      return "style-sheet";
    case "subdocument":
      return "document";
    // Not perfect match, but probably good enough
    case "xmlhttprequest":
    case "other":
      return "raw";
    default:
      return type;
  }
};

const isResourceTypeOption = ([option, value]) =>
  typeof value === "boolean" && option !== "third-party" &&
  !option.startsWith("generic");

const mapOptionsToTrigger = (options) =>
  parseOptions(options)
    .reduce((acc, optionTuple, index, array) => {
      const [option, value] = optionTuple;
      if (isResourceTypeOption(optionTuple)) {
        const firstResourceType = array.find(isResourceTypeOption);
        if (value !== firstResourceType[1]) {
          throw new Error(
            `Resource type options might not mix includes and excludes, got "${options}"`,
          );
        }
      }

      switch (option) {
        case "domain": {
          const isExemptedDomains = isDomainExemption(value);
          const domains = value
            .split(/\|/g)
            .filter(Boolean)
            .map((domain) => {
              const isExemption = isDomainExemption(domain);
              if (
                !isExemptedDomains && isExemption ||
                isExemptedDomains && !isExemption
              ) {
                throw new Error(
                  `Domain option might not mix includes and excludes, got "${value}"`,
                );
              }
              return toASCIIDomain(domain.substr(isExemption ? 1 : 0));
            });
          if (!domains.length) {
            break;
          }
          Object.assign(
            acc,
            domainTrigger(isExemptedDomains ? "unless" : "if", domains),
          );
          break;
        }
        case "third-party": {
          acc["load-type"] = [value ? "third-party" : "first-party"];
          break;
        }
        case "font":
        case "media":
        case "other":
        case "subdocument":
        case "xmlhttprequest":
        case "document":
        case "image":
        case "popup":
        case "script":
        case "stylesheet": {
          const resourceType = mapResourceType(option);
          if (value === false) {
            acc["resource-type"] = (acc["resource-type"] || RESOURCE_TYPES)
              .filter((t) => t !== resourceType);
          } else {
            acc["resource-type"] = (acc["resource-type"] || []).concat(
              resourceType,
            );
          }
          break;
        }
        case "generichide":
        case "genericblock": {
          // This will cause the exemption to be applied to all previous rules,
          // while not perfect, it's safer than ignoring it
          break;
        }
        default: {
          throw new Error(`Unsupported option "${option}"`);
        }
      }
      return acc;
    }, {});

const escapeFilterLiteral = (text) =>
  text.replace(/[-\/\\$+?.()|[\]{}]/g, "\\$&");

const mapFilterToRegExp = (filter) =>
  escapeFilterLiteral(punycode.toASCII(filter))
    .replace(/\*/g, ".*")
    .replace(/\^$/, "([?/].*)?$")
    .replace(/\^/, "[?/]");

// A domain anchor starts at a hostname label. Keep wildcards in the host
// out of the path, and translate the rest as an ordinary URL filter.
const domainAnchoredRegExp = (filter) => {
  const [, host, suffix] = /^([^/:?#^]*)(.*)$/.exec(filter);
  const hostPattern = punycode.toASCII(host).split("*").map(escapeFilterLiteral)
    .join("[^/:?#@]*");
  const prefix = "^[a-z][a-z0-9+.\\-]*://([^/?#@]*@)?([^/:?#@]+\\.)?";
  const endOfHost = "(:[0-9]+)?([/?#].*)?$";
  if (suffix === "^") return prefix + hostPattern + endOfHost;
  // Without ^, the final hostname label may be a prefix.
  if (!suffix) return prefix + hostPattern + "[^/:?#@]*" + endOfHost;
  if (suffix.startsWith("^")) {
    return prefix + hostPattern + "(:[0-9]+)?[/?#]" +
      mapFilterToRegExp(suffix.slice(1));
  }
  return prefix + hostPattern + mapFilterToRegExp(suffix);
};

const mapBlockLineToFilter = (line) => {
  const [filter, options] = line.split(
    OPTION_SEPARATOR,
  );
  return {
    "url-filter": isBlock(filter)
      ? domainAnchoredRegExp(filter.slice(BLOCK_PREFIX.length))
      : mapFilterToRegExp(filter),
    ...mapOptionsToTrigger(options),
  };
};

const isWildcardDomain = (domain) => domain.endsWith(".*");

const toASCIIDomain = (domain) =>
  isWildcardDomain(domain)
    ? `${punycode.toASCII(domain.slice(0, -2))}.*`
    : punycode.toASCII(domain);

// Safari's "if-domain" can't express "google.*", so match the page URL instead.
// The optional group allows two-part suffixes such as "co.uk" or "com.au".
const domainToTopURL = (domain) => {
  const escape = (s) => s.replace(/[.\-]/g, "\\$&");
  const host = isWildcardDomain(domain)
    ? `${escape(domain.slice(0, -2))}\\.([a-z][a-z][a-z]?\\.)?[a-z]+`
    : escape(domain);
  return `^https?://([^/]+\\.)?${host}[:/]`;
};

const domainTrigger = (kind, domains) =>
  domains.some(isWildcardDomain)
    ? { [`${kind}-top-url`]: domains.map(domainToTopURL) }
    : { [`${kind}-domain`]: domains.map((domain) => `*${domain}`) };

// Whether a rule for `outer` also applies to `inner`.
const covers = (outer, inner) => {
  if (outer === inner) return true;
  if (!isWildcardDomain(outer)) return inner.endsWith(`.${outer}`);
  const name = outer.slice(0, -2).replace(/\./g, "\\.");
  return new RegExp(`(^|\\.)${name}\\.([a-z]{2,3}\\.)?([a-z]+|\\*)$`).test(
    inner,
  );
};

const parseElementHide = (line) => {
  if (line.startsWith("[$")) {
    throw new Error(`Rule modifiers not supported, got "${line}"`);
  }
  const isAllow = isElementHideException(line);
  const separator = isAllow
    ? ELEMENT_HIDE_EXCEPTION_SEPARATOR
    : ELEMENT_HIDE_SEPARATOR;
  const [domains, selector] = line.split(separator);
  if (hasUnsupportedSelectors(selector)) {
    throw new Error(`Custom CSS extensions not supported, got "${line}"`);
  }
  const include = [];
  const exclude = [];
  for (const domain of domains.split(",").filter(Boolean)) {
    if (isDomainExemption(domain)) {
      exclude.push(toASCIIDomain(domain.slice(1)));
    } else {
      include.push(toASCIIDomain(domain));
    }
  }
  if (isAllow && exclude.length) {
    throw new Error(
      `Negated domains in exceptions not supported, got "${line}"`,
    );
  }
  return { isAllow, selector, include, exclude };
};

const hideRule = (selector, include, exclude) => ({
  trigger: {
    "url-filter": ".*",
    ...(include.length
      ? domainTrigger("if", include)
      : exclude.length
      ? domainTrigger("unless", exclude)
      : {}),
  },
  action: { type: "css-display-none", selector },
});

// Converts a single rule. Element hiding exceptions have no Safari equivalent
// on their own (they're applied by `convert`), so they return null.
export const transformLine = (line) => {
  if (line.startsWith("[$")) {
    throw new Error(`Rule modifiers not supported, got "${line}"`);
  }
  if (isExactAddressBlock(line)) {
    throw new Error(`Exact address block parsing not supported, got "${line}"`);
  }
  if (isExtendedSelector(line)) {
    throw new Error(`Extended selector parsing not supported, got "${line}"`);
  }
  if (isSnippet(line)) {
    throw new Error(`Snippet block parsing not supported, got "${line}"`);
  }

  if (isElementHide(line) || isElementHideException(line)) {
    const { isAllow, selector, include, exclude } = parseElementHide(line);
    // Safari can't combine both; included domains win unless `convert` can
    // resolve the exclusion.
    return isAllow ? null : hideRule(selector, include, exclude);
  }

  return {
    trigger: mapBlockLineToFilter(line.replace(/^@@/, "")),
    action: {
      type: isException(line) ? "ignore-previous-rules" : "block",
    },
  };
};

const trim = (s) => s.trim();

// "@@||example.com^$generichide" turns off generic element hiding on a site.
const GENERICHIDE_EXCEPTION = /^@@\|\|([^/^$*]+)\^?\$generichide$/;

// Converts filter lists, given in order, into Safari content blocker rules.
//
// Safari's only exception mechanism, "ignore-previous-rules", switches off
// every earlier rule that matches, not just the one being excepted. So element
// hiding exceptions are instead applied by narrowing the domains of the rules
// with the same selector, and all element hiding rules are emitted after the
// network exceptions so that those can't cancel them.
//
// An exception applies to rules in its own list and in earlier lists, which
// lets the lists that come later override it.
export function convert(...lists) {
  const network = [];
  const hides = [];
  const exceptions = new Map(); // selector -> [{ domains, list }]
  const genericHideExceptions = []; // [{ domain, list }]

  lists.forEach((data, list) => {
    const networkExceptions = [];
    for (const line of data.split("\n").map(trim).filter(isRule)) {
      const genericHide = line.match(GENERICHIDE_EXCEPTION);
      if (genericHide) {
        genericHideExceptions.push({
          domain: toASCIIDomain(genericHide[1]),
          list,
        });
      } else if (isElementHide(line) || isElementHideException(line)) {
        const rule = parseElementHide(line);
        if (rule.isAllow) {
          const found = exceptions.get(rule.selector) || [];
          found.push({ domains: rule.include, list });
          exceptions.set(rule.selector, found);
        } else {
          hides.push({ ...rule, list });
        }
      } else if (isException(line)) {
        networkExceptions.push(transformLine(line));
      } else {
        network.push(transformLine(line));
      }
    }
    // Safari ignores only preceding rules. Keep exceptions behind every block
    // from their own list, but ahead of overrides from the next list.
    network.push(...networkExceptions);
  });

  const cosmetic = [];
  // Rules with an exception on a subdomain of one of their domains, which
  // can't be expressed in a single trigger. Keyed by the excepted domains.
  const carved = new Map();

  for (const { selector, include, exclude, list } of hides) {
    const applicable = (exceptions.get(selector) || [])
      .filter((e) => e.list >= list);
    if (applicable.some((e) => !e.domains.length)) continue;

    const excluded = [
      ...new Set([
        ...exclude,
        ...applicable.flatMap((e) => e.domains),
        ...(include.length ? [] : genericHideExceptions
          .filter((e) => e.list >= list)
          .map((e) => e.domain)),
      ]),
    ];

    if (!include.length) {
      cosmetic.push(hideRule(selector, [], excluded));
      continue;
    }

    const remaining = include.filter((i) =>
      !excluded.some((e) => covers(e, i))
    );
    if (!remaining.length) continue;

    const subdomains = excluded
      .filter((e) => remaining.some((i) => covers(i, e)))
      .sort();
    const rule = hideRule(selector, remaining, []);
    if (subdomains.length) {
      const key = subdomains.join(",");
      if (!carved.has(key)) carved.set(key, { subdomains, rules: [] });
      carved.get(key).rules.push(rule);
    } else {
      cosmetic.push(rule);
    }
  }

  // These go first, so that their "ignore-previous-rules" only reaches the
  // other carved out rules.
  const prelude = [...carved.values()].flatMap(({ subdomains, rules }) => [
    ...rules,
    {
      trigger: { "url-filter": ".*", ...domainTrigger("if", subdomains) },
      action: { type: "ignore-previous-rules" },
    },
  ]);

  return [...prelude, ...network, ...cosmetic];
}
