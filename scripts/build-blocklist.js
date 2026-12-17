import { convert } from "./src/convert.js";

// Order matters: an exception rule ("@@" / "#@#") applies to its own list and
// the ones before it, so later lists can override earlier exceptions.
const LISTS = [
  "../data/vendor/adguard-mobile-app.txt",
  "../data/vendor/fanboy-cookiemonster.txt",
  "../data/generic.txt",
  "../data/third-party.txt",
  "../data/site-specific.txt",
  "../data/app-banners.txt",
];

const IGNORE_LIST = "../data/ignored.txt";

const stringify = (data) =>
  Deno.env.get("MINIFY") ? JSON.stringify(data) : JSON.stringify(data, null, 2);

const resolveRelative = (path) => new URL(path, import.meta.url).pathname;

const readTextFile = (path) =>
  new TextDecoder("utf-8").decode(Deno.readFileSync(path));

const decoder = new TextDecoder("utf-8");

const IGNORED = readTextFile(resolveRelative(IGNORE_LIST)).split("\n");

const stripIgnored = (string) =>
  string.split("\n").filter((rule) => !IGNORED.includes(rule)).join("\n");

const lists = LISTS
  .map(resolveRelative)
  .map(readTextFile)
  .map(stripIgnored);

console.log(stringify(convert(...lists)));
