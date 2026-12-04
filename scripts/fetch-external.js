import { transformLine } from "./src/convert.js";
import { hasUnsupportedExtendedSyntax } from "./src/validation.js";

const resolveRelative = (path) => new URL(path, import.meta.url).pathname;

const DESTINATION_DIR = resolveRelative("../data/vendor");
const ADGUARD_MOBILE_APP =
  "https://raw.githubusercontent.com/AdguardTeam/AdguardFilters/master/AnnoyancesFilter/MobileApp/sections";
const SOURCES = {
  "fanboy-cookiemonster": [
    "https://secure.fanboy.co.nz/fanboy-cookiemonster.txt",
  ],
  // "Open in app" / "Get the app" banners. Allowlist goes last so its
  // exceptions apply to the preceding rules.
  "adguard-mobile-app": [
    `${ADGUARD_MOBILE_APP}/mobile-app_general.txt`,
    `${ADGUARD_MOBILE_APP}/mobile-app_specific.txt`,
    `${ADGUARD_MOBILE_APP}/mobile-app_allowlist.txt`,
  ],
};

const isCommentOrBlank = (line) => !line.trim() || line.startsWith("!");

const isConvertible = (line) => {
  if (hasUnsupportedExtendedSyntax(line)) return false;
  try {
    transformLine(line.trim());
    return true;
  } catch {
    return false;
  }
};

const fetchText = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Fetching ${url} failed with status ${response.status}`);
  }
  return response.text();
};

await Promise.all(
  Object.entries(SOURCES).map(async ([name, urls]) => {
    const data = (await Promise.all(urls.map(fetchText)))
      .join("\n")
      .split("\n")
      .filter((line) => isCommentOrBlank(line) || isConvertible(line))
      .join("\n");
    const destination = `${DESTINATION_DIR}/${name}.txt`;
    await Deno.writeTextFile(destination, data);
    console.info(`Saved ${urls.join(", ")} to ${destination}`);
  }),
);
