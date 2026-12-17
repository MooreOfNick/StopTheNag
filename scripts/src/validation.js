export const hasUnsupportedSelectors = (selector) =>
  selector.includes(":has-text") ||
  selector.includes(":xpath") ||
  selector.includes(":-abp");

// Extended syntax used by AdGuard/uBlock lists (scriptlets, JS/CSS injection,
// HTML filtering and procedural cosmetic filters) that Safari content
// blockers cannot express.
const UNSUPPORTED_EXTENDED_SYNTAX = [
  "#%#",
  "#@%#",
  "#$#",
  "#@$#",
  "#$?#",
  "#@$?#",
  "#?#",
  "#@?#",
  "$$",
  "$@$",
  ":upward(",
  ":contains(",
  ":matches-css",
  ":matches-attr",
  ":matches-path",
  ":min-text-length",
  ":remove(",
  ":style(",
  ":watch-attr",
  ":others(",
  ":if(",
  ":if-not(",
];

export const hasUnsupportedExtendedSyntax = (line) =>
  // AdGuard rule modifiers, such as "[$path=/maps]example.com##.a"
  line.startsWith("[$") || hasUnsupportedSelectors(line) ||
  UNSUPPORTED_EXTENDED_SYNTAX.some((token) => line.includes(token));
