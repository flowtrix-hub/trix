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
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
