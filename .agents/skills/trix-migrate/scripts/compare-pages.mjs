#!/usr/bin/env node
/**
 * Holds a migrated page up to the original it replaces, content first.
 *
 * Pixel equality isn't the aim: Trix lands spacing on its token steps, so an
 * image diff would drown real faults in noise. Content is held to an exact
 * match, since that is where a migration quietly breaks; a CMS list wired to
 * another collection still renders, only with other items in it. Both pages
 * are counted (headings, links, images, form fields, words) and anything the
 * rebuild dropped is named. With --shots, screenshots of both sides are kept
 * for a person to look over.
 *
 *   node .agents/skills/trix-migrate/scripts/compare-pages.mjs --live <url> --local <url> [--shots]
 *
 * Works for any platform's pages: nothing here assumes Webflow.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { promisify } from "node:util";

const RULE = "─".repeat(66);
// Relative links resolve against a host that can't exist, so they always read as the page's own.
const BASE = "https://x.invalid";
const BROWSERS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
// Fields a visitor never fills in.
const UNCOUNTED_TYPES = new Set(["submit", "hidden"]);
const VIEWS = [
  ["desktop", 1440],
  ["mobile", 390],
];

// The Latin-1 references, &nbsp; to &yuml;, run in code point order from U+00A0.
const LATIN1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";
const SYMBOLS = {
  quot: 34,
  amp: 38,
  apos: 39,
  lt: 60,
  gt: 62,
  OElig: 338,
  oelig: 339,
  Scaron: 352,
  scaron: 353,
  Yuml: 376,
  fnof: 402,
  circ: 710,
  tilde: 732,
  ensp: 8194,
  emsp: 8195,
  thinsp: 8201,
  zwnj: 8204,
  zwj: 8205,
  lrm: 8206,
  rlm: 8207,
  ndash: 8211,
  mdash: 8212,
  lsquo: 8216,
  rsquo: 8217,
  sbquo: 8218,
  ldquo: 8220,
  rdquo: 8221,
  bdquo: 8222,
  dagger: 8224,
  Dagger: 8225,
  bull: 8226,
  hellip: 8230,
  permil: 8240,
  prime: 8242,
  Prime: 8243,
  lsaquo: 8249,
  rsaquo: 8250,
  euro: 8364,
  trade: 8482,
  larr: 8592,
  uarr: 8593,
  rarr: 8594,
  darr: 8595,
  harr: 8596,
  minus: 8722,
  infin: 8734,
  ne: 8800,
  le: 8804,
  ge: 8805,
  check: 10003,
};
// ponytail: about 150 of HTML's 2,231 names, the ones page text uses. Any
// other name stays as written; add it here if a page needs it.
const NAMED = new Map([
  ...LATIN1.split(" ").map((name, i) => [name, String.fromCharCode(160 + i)]),
  ...Object.entries(SYMBOLS).map(([name, code]) => [
    name,
    String.fromCodePoint(code),
  ]),
]);

// One pass, so &amp;quot; comes out as &quot; and not as a quote mark.
const decode = (text) =>
  text.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z][a-z\d]*));/gi,
    (reference, decimal, hex, name) => {
      if (name) return NAMED.get(name) ?? reference;
      const code = decimal ? Number(decimal) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : reference;
    },
  );

const textOf = (fragment) =>
  decode(fragment.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

// One attribute from a tag's attribute text, by its whole name, however it is quoted.
function attr(attributes, name) {
  const pairs = attributes.matchAll(
    /(?<key>[^\s"'=<>/]+)(?:\s*=\s*(?:"(?<dq>[^"]*)"|'(?<sq>[^']*)'|(?<bare>[^\s>]+)))?/g,
  );
  for (const { groups } of pairs) {
    if (groups.key.toLowerCase() === name) {
      return groups.dq ?? groups.sq ?? groups.bare ?? "";
    }
  }
}
const groupsOf = (text, pattern) =>
  Array.from(text.matchAll(pattern), (match) => match.groups);

// Tags that never take a closing one.
const VOID = new Set(
  "area base br col embed hr img input link meta source track wbr".split(" "),
);

// What a visitor never sees on arrival: a `hidden` element, a dialog that
// isn't open, a template, and what only shows without JavaScript.
const unseen = (tag, attributes) =>
  tag === "template" ||
  tag === "noscript" ||
  (tag === "dialog" && attr(attributes, "open") === undefined) ||
  attr(attributes, "hidden") !== undefined;

// The page without each element `drop` picks, from its opening tag through
// the closing tag that matches it, elements of the same name nested inside
// counted.
function without(html, drop) {
  let kept = "";
  let from = 0;
  let name = "";
  let depth = 0;
  for (const match of html.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
    const [whole, closing, tagName, attributes] = match;
    const tag = tagName.toLowerCase();
    const end = match.index + whole.length;
    if (depth) {
      if (tag !== name || attributes.endsWith("/")) continue;
      depth += closing ? -1 : 1;
      if (depth === 0) from = end;
      continue;
    }
    if (closing || !drop(tag, attributes)) continue;
    kept += html.slice(from, match.index);
    from = end;
    if (!VOID.has(tag) && !attributes.endsWith("/")) [name, depth] = [tag, 1];
  }
  // An element never closed runs to the end of the page.
  return depth ? kept : kept + html.slice(from);
}

// The two sides never share an origin, so links into the page's own site
// compare by path. A link anywhere else has to match as a whole address.
function linkTarget(href, ownHost) {
  let url;
  try {
    url = new URL(href, BASE);
  } catch {
    return href.replace(/\/$/, "") || "/";
  }
  if (url.host !== "x.invalid" && url.host !== ownHost) return url.href;
  return url.pathname.replace(/\/$/, "") || "/";
}

// What the page reads as, held to what a visitor sees. Words and form fields
// count inside <main> when both sides have one (inMain), so a nav, a footer
// or a cookie banner the rebuild adds or drops doesn't swing them.
// ponytail: CSS isn't read, so text hidden only by a stylesheet still counts.
function fingerprint(html, pageUrl, inMain) {
  const ownHost = new URL(pageUrl).host;
  const clean = without(
    html
      .replace(/<script\b.*?<\/script>/gis, "")
      .replace(/<style\b.*?<\/style>/gis, "")
      .replace(/<!--.*?-->/gs, ""),
    unseen,
  );
  const main =
    (inMain && /<main\b[^>]*>(.*)<\/main\s*>/is.exec(clean)?.[1]) || clean;

  // Keyed by level and text together, written the way the report prints them.
  const headings = groupsOf(
    clean,
    /<h(?<level>[1-6])\b[^>]*>(?<inner>.*?)<\/h\k<level>\s*>/gis,
  ).flatMap(({ level, inner }) => {
    const text = textOf(inner);
    return text === "" ? [] : [`h${level}  ${text}`];
  });

  // Kept as distinct pairs: the same link twice in a menu is still one link.
  const linkPairs = new Map();
  for (const anchor of groupsOf(
    clean,
    /<a\b(?<rest>[^>]*)>(?<inner>.*?)<\/a\s*>/gis,
  )) {
    const href = attr(anchor.rest, "href");
    if (href === undefined || href.startsWith("#")) continue;
    const target = linkTarget(href, ownHost);
    const label = textOf(anchor.inner);
    linkPairs.set(JSON.stringify([target, label]), { target, label });
  }

  const alts = groupsOf(clean, /<img\b(?<rest>[^>]*)>/gi).map(({ rest }) =>
    decode(attr(rest, "alt") ?? ""),
  );

  const fields = groupsOf(
    main,
    /<(?<tag>input|select|textarea)\b(?<rest>[^>]*)>/gi,
  )
    .map(({ tag, rest }) => ({
      type: attr(rest, "type") ?? tag,
      name: attr(rest, "name"),
    }))
    .filter(({ type }) => !UNCOUNTED_TYPES.has(type))
    .map(({ type, name }) => name ?? `(unnamed ${type})`);

  // A select shows one option, not its whole list.
  const words = textOf(main.replace(/<select\b.*?<\/select\s*>/gis, " "))
    .split(" ")
    .filter(Boolean).length;
  return { headings, links: linkPairs, alts, fields, words };
}

// Tallies, not sets: three equal card titles rebuilt as one means two cards went missing.
function tally(list) {
  const seen = new Map();
  for (const item of list) seen.set(item, (seen.get(item) ?? 0) + 1);
  return seen;
}

// Only a 2xx answer counts as the page; anything else stops the run.
const load = (url) =>
  fetch(url, { headers: { "user-agent": "trix-migrate" } }).then((answer) => {
    if (answer.status < 200 || answer.status > 299) {
      throw new Error(`${url} → HTTP ${answer.status}`);
    }
    return answer.text();
  });

const cli = process.argv.slice(2);
const valueOf = (flag) =>
  cli.includes(flag) ? cli[cli.indexOf(flag) + 1] : undefined;
const liveUrl = valueOf("--live");
const localUrl = valueOf("--local");
if (!liveUrl || !localUrl) {
  console.error(
    "usage: compare-pages.mjs --live <url> --local <url> [--shots]",
  );
  process.exit(1);
}

let pages;
try {
  pages = await Promise.all([load(liveUrl), load(localUrl)]);
} catch (error) {
  console.error(`Couldn't load both pages: ${error.message}`);
  process.exit(1);
}
const emit = (...lines) => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};
const inMain = pages.every((html) => /<main\b/i.test(html));
const live = fingerprint(pages[0], liveUrl, inMain);
const local = fingerprint(pages[1], localUrl, inMain);

// Chrome text shifts the word total a little either way; only a wide gap means content went missing.
const drift =
  live.words === 0 ? 0 : Math.abs(live.words - local.words) / live.words;
const checks = [
  ["headings", live.headings.length, local.headings.length],
  ["links", live.links.size, local.links.size],
  ["images", live.alts.length, local.alts.length],
  [
    inMain ? "form fields in <main>" : "form fields",
    live.fields.length,
    local.fields.length,
  ],
].map(([label, a, b]) => ({
  label,
  passes: a === b,
  detail: `${a} live · ${b} local`,
}));
checks.push({
  label: inMain ? "word count in <main>" : "word count",
  passes: drift < 0.1,
  detail: `${live.words} live · ${local.words} local (${(drift * 100).toFixed(1)}% apart)`,
});
let problems = checks.filter((check) => !check.passes).length;

emit(
  `live  ${liveUrl}`,
  `local ${localUrl}`,
  RULE,
  "",
  "PARITY OF CONTENT, LIVE AGAINST LOCAL",
  ...checks.map(
    ({ label, passes, detail }) =>
      `  ${passes ? "ok  " : "MISS"}  ${label.padEnd(22)} ${detail}`,
  ),
);

const liveHeadings = tally(live.headings);
const localHeadings = tally(local.headings);
const lostHeadings = [];
for (const [heading, n] of liveHeadings) {
  const missing = n - (localHeadings.get(heading) ?? 0);
  if (missing > 0) {
    problems += missing;
    lostHeadings.push(
      n === 1 ? heading : `${heading}  (${missing} of ${n} missing)`,
    );
  }
}
const extraHeadings = [...localHeadings].flatMap(([heading, n]) => {
  const surplus = n - (liveHeadings.get(heading) ?? 0);
  if (surplus <= 0) return [];
  return [surplus === 1 ? heading : `${heading}  ×${surplus}`];
});
const localTargets = new Set(
  Array.from(local.links.values(), (link) => link.target),
);
const lostLinks = Array.from(live.links.values())
  .filter(({ target }) => !localTargets.has(target))
  .map(({ target, label }) => `${target.padEnd(34)} "${label}"`);
const localAlts = new Set(local.alts);
const lostAlts = live.alts
  .filter((alt) => alt !== "" && !localAlts.has(alt))
  .map((alt) => `"${alt}"`);
const localFields = new Set(local.fields);
const lostFields = live.fields.filter((name) => !localFields.has(name));
problems += lostLinks.length + lostAlts.length + lostFields.length;

for (const [title, lines] of [
  ["LIVE HEADINGS MISSING FROM THE REBUILD", lostHeadings],
  ["HEADINGS ONLY THE REBUILD HAS", extraHeadings],
  ["LIVE LINKS MISSING FROM THE REBUILD", lostLinks],
  ["IMAGE ALT TEXT LOST ON THE WAY", lostAlts],
  ["FORM FIELDS MISSING LOCALLY", lostFields],
]) {
  if (lines.length > 0) emit("", title, ...lines.map((line) => `  ${line}`));
}

if (cli.includes("--shots")) await screenshots();

emit(
  "",
  RULE,
  problems === 0
    ? "Every content check passed. Screenshots still catch what a text count can't."
    : `${problems} parity problem(s). Fix each one: the local page must carry everything the live page does.`,
);
process.exitCode = problems === 0 ? 0 : 1;

async function screenshots() {
  const browser = BROWSERS.find((path) => existsSync(path));
  if (browser === undefined) {
    emit("", "(no supported browser installed, so no screenshots)");
    return;
  }
  const slug =
    new URL(localUrl).pathname
      .replaceAll("/", "-")
      .replace(/^-/, "")
      .replace(/-$/, "") || "index";
  const folder = `.trix/compare/${slug}`;
  mkdirSync(folder, { recursive: true });
  const shoot = promisify(execFile);
  let saved = 0;
  for (const [side, url] of [
    ["live", liveUrl],
    ["local", localUrl],
  ]) {
    for (const [view, width] of VIEWS) {
      const shot = `${folder}/${side}--${view}.png`;
      // A shot left over from an earlier run would pass for this one.
      rmSync(shot, { force: true });
      try {
        await shoot(browser, [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          `--window-size=${width},3200`,
          `--screenshot=${shot}`,
          url,
        ]);
        if (!existsSync(shot)) throw new Error("the browser wrote no image");
        saved += 1;
      } catch (error) {
        emit(
          `  no ${view} screenshot of ${url}: ${error.message.split("\n")[0]}`,
        );
      }
    }
  }
  if (saved === 0) return;
  emit(
    "",
    `Screenshots of both sides: .trix/compare/${slug}/, to open next to each other.`,
    "Small offsets are expected, since every gap now comes from a spacing token.",
    "What counts is a section gone or text that differs; a nudge of a few pixels doesn't.",
  );
}
