#!/usr/bin/env node
/**
 * `npm run seo`'s structured data count (scripts/seo/audit.ts): a JSON-LD
 * block with `@context` and a `@graph` array is valid, each typed node in it
 * is reported, and only a node without `@type`, a block without `@context` or
 * one that doesn't parse counts as invalid. A site whose every page is
 * noindex (`/*` in NOINDEX_ROUTES, before launch) is a warning, and an error
 * with `--production`. Runs the audit on small sites in a scratch folder, in
 * Chrome.
 *
 * Usage
 *   npm run test:seo
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const audit = resolve("scripts/seo/audit.ts");
const root = mkdtempSync(join(tmpdir(), "trix-seo-"));
const site = join(root, "site");
mkdirSync(site);

const ld = (json: string) =>
  `<script type="application/ld+json">${json}</script>`;
const context = `"@context": "https://schema.org"`;
const pages: Record<string, string> = {
  graph: ld(
    `{ ${context}, "@graph": [{ "@type": "Organization", "name": "A" }, { "@type": "WebSite", "name": "A" }] }`,
  ),
  "graph-untyped": ld(
    `{ ${context}, "@graph": [{ "@type": "Organization" }, { "name": "no type" }] }`,
  ),
  "graph-no-context": ld(`{ "@graph": [{ "@type": "Organization" }] }`),
  plain: ld(`{ ${context}, "@type": "Organization" }`),
  array: ld(
    `[{ ${context}, "@type": "Organization" }, { ${context}, "@type": "WebSite" }]`,
  ),
  broken: ld(`{ ${context}, "@type": `),
};
const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>${body}</head><body><h1>${title}</h1>${Object.keys(
    pages,
  )
    .map((name) => `<a href="/${name}">${name}</a>`)
    .join(" ")}</body></html>`;
writeFileSync(join(site, "index.html"), page("Home", ""));
for (const [name, body] of Object.entries(pages))
  writeFileSync(join(site, `${name}.html`), page(name, body));

spawnSync("node", [audit, "--dir", "site"], { cwd: root, encoding: "utf8" });
const report = JSON.parse(
  readFileSync(join(root, ".trix/seo-audit.json"), "utf8"),
) as {
  pages: { path: string; schema?: { types: string[]; invalid: number } }[];
};
const schema = (name: string) => {
  const found = report.pages.find((p) => p.path === `/${name}`)?.schema;
  assert.ok(found, `/${name} was crawled`);
  return found;
};

assert.deepEqual(
  schema("graph"),
  { types: ["Organization", "WebSite"], invalid: 0 },
  "a @graph block is valid, and each of its nodes is reported",
);
assert.deepEqual(
  schema("graph-untyped"),
  { types: ["Organization"], invalid: 1 },
  "a @graph node without @type is invalid; its typed neighbour still counts",
);
assert.equal(
  schema("graph-no-context").invalid,
  1,
  "a @graph block without @context is invalid",
);
assert.deepEqual(schema("plain"), { types: ["Organization"], invalid: 0 });
assert.deepEqual(schema("array"), {
  types: ["Organization", "WebSite"],
  invalid: 0,
});
assert.deepEqual(schema("broken"), { types: [], invalid: 1 });

console.log("The SEO audit reads structured data as written: 6 cases pass.");

// A site kept out of search until launch: every page noindex.
const hidden = join(root, "hidden");
mkdirSync(hidden);
writeFileSync(
  join(hidden, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Soon</title><meta name="robots" content="noindex, nofollow"></head><body><h1>Soon</h1></body></html>`,
);
const hiddenSite = (...flags: string[]) => {
  spawnSync("node", [audit, "--dir", "hidden", ...flags], {
    cwd: root,
    encoding: "utf8",
  });
  const { findings } = JSON.parse(
    readFileSync(join(root, ".trix/seo-audit.json"), "utf8"),
  ) as { findings: { level: string; issue: string }[] };
  return findings.find((f) => /every page is noindex/.test(f.issue))?.level;
};
assert.equal(hiddenSite(), "warning", "before launch, a warning");
assert.equal(hiddenSite("--production"), "error", "in production, an error");
console.log(
  "A site kept out of search: a warning, and an error in production.",
);

// The CMS-ready checks: a page is a run of sections, structured data sits in
// the head, content images have alt text, and there is one h1. CMS_READY in
// src/consts.ts makes them errors (true) or warnings (false).
const cms = join(root, "cms");
mkdirSync(join(cms, "src"), { recursive: true });
mkdirSync(join(cms, "dist"));
const doc = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`;
writeFileSync(
  join(cms, "dist/index.html"),
  doc(
    "Home",
    `<main><section><h1>One</h1></section>Loose words<div class="x y"></div><script>1</script><section><h1>Two</h1></section></main>` +
      ld(`{ ${context}, "@type": "Organization" }`) +
      `<img alt="" src="a.png"><span aria-hidden="true"><img alt="" src="b.png"></span>` +
      `<a href="/plain">plain</a> <a href="/style-guide">style guide</a>`,
  ),
);
// No <main> at all: nothing to say about sections.
writeFileSync(join(cms, "dist/plain.html"), doc("Plain", "<h1>Plain</h1>"));
// The demo routes are left out of the group.
writeFileSync(
  join(cms, "dist/style-guide.html"),
  doc("Style guide", `<main><h1>Guide</h1><div class="z"></div></main>`),
);
type Found = { level: string; page: string; issue: string };
const cmsFindings = (consts: string | null, ...flags: string[]) => {
  rmSync(join(cms, "src/consts.ts"), { force: true });
  if (consts !== null) writeFileSync(join(cms, "src/consts.ts"), consts);
  spawnSync("node", [audit, "--dir", "dist", ...flags], {
    cwd: cms,
    encoding: "utf8",
  });
  return (
    JSON.parse(readFileSync(join(cms, ".trix/seo-audit.json"), "utf8")) as {
      findings: Found[];
    }
  ).findings;
};
const find = (all: Found[], pattern: RegExp, page = "/") =>
  all.find((f) => f.page === page && pattern.test(f.issue));
const between = /between its sections/;
const inBody = /JSON-LD block\(s\) in <body>/;
const emptyAlt = /content image with empty alt/;
const manyH1 = /h1 elements/;

const ready =
  "export const CMS_READY: boolean = true;\nexport const DEMO_PAGES: boolean = true;";
const on = cmsFindings(ready);
assert.equal(find(on, between)?.level, "error", "a div between sections");
assert.ok(
  on.some((f) => /<main> holds div\.x between/.test(f.issue)),
  "named by its tag and first class",
);
assert.ok(
  on.some((f) => /<main> holds script between/.test(f.issue)),
  "a loose script between sections is flagged too: it belongs inside its section",
);
assert.ok(
  on.some((f) => /<main> holds text "Loose words" between/.test(f.issue)),
  "loose text between sections is flagged too",
);
assert.equal(find(on, inBody)?.level, "error", "JSON-LD in the body");
assert.equal(find(on, emptyAlt)?.level, "error", "a content image, alt empty");
assert.match(find(on, emptyAlt)!.issue, /a\.png/);
assert.ok(
  !on.some((f) => /b\.png/.test(f.issue)),
  "an image inside aria-hidden is decoration",
);
assert.equal(find(on, manyH1)?.level, "error", "two h1s, while CMS_READY");
assert.equal(
  find(on, between, "/plain"),
  undefined,
  "a page without <main> has no sections to judge",
);
assert.equal(
  find(on, between, "/style-guide"),
  undefined,
  "the demo routes are left out while DEMO_PAGES is on",
);
assert.equal(
  find(
    cmsFindings(
      ready.replace(
        "DEMO_PAGES: boolean = true",
        "DEMO_PAGES: boolean = false",
      ),
    ),
    between,
    "/style-guide",
  )?.level,
  "error",
  "with DEMO_PAGES off, /style-guide is one of the site's own pages",
);

const off = cmsFindings("export const CMS_READY = false;");
assert.equal(
  find(off, between)?.level,
  "warning",
  "CMS_READY false: a warning",
);
assert.equal(find(off, inBody)?.level, "warning");
assert.equal(find(off, emptyAlt)?.level, "warning");
assert.equal(find(off, manyH1)?.level, "warning", "two h1s stay a warning");

assert.equal(
  find(cmsFindings(null), between),
  undefined,
  "no src/consts.ts: not a Trix project, so no CMS checks",
);
assert.equal(
  find(cmsFindings("export const CMS_READY = true;", "--cms", "off"), between),
  undefined,
  "--cms off leaves the group out",
);
console.log(
  "The CMS-ready checks: errors while CMS_READY, warnings without, skipped where they don't apply.",
);
