#!/usr/bin/env node
/**
 * Proves a refactor changed nothing a visitor or a search engine gets: save
 * the build before, build again after, and compare every file byte for byte.
 *
 * Usage
 *   npm run snapshot        saves dist/ into .trix/snapshot
 *   npm run snapshot:diff   builds, then compares dist/ with the snapshot
 *   options: --dist dist  --to .trix/snapshot
 *
 * diff exits 0 when every file is identical, 1 on any difference (one line
 * per file), 2 when there is no snapshot. An .html file whose parsed document
 * is the same (it differs only in how the HTML is written: escaping such as
 * `'` against `&#39;`, attribute quoting, optional tags) is listed on its own
 * under "Same page after parsing", for a person to read; it still exits 1.
 */

import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { parse, serialize } from "parse5";
import { args } from "./measure/browser.ts";

const [command] = process.argv.slice(2);
const opts = args();
const dist = String(opts.dist ?? "dist");
const to = String(opts.to ?? ".trix/snapshot");

// Script and style text is compared as written, so only an entity in markup
// or an attribute counts as escaping. serialize() prints just the doctype's
// name, yet a public id changes the browser's rendering mode: compare it too.
const samePage = (a: Buffer, b: Buffer) => {
  const [x, y] = [parse(a.toString()), parse(b.toString())];
  const doctype = (d: typeof x) => {
    const t = d.childNodes.find((n) => n.nodeName === "#documentType");
    return t && "publicId" in t ? [t.name, t.publicId, t.systemId] : [];
  };
  return (
    serialize(x) === serialize(y) &&
    JSON.stringify(doctype(x)) === JSON.stringify(doctype(y))
  );
};

const files = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)))
    .sort();

if (command === "save") {
  rmSync(to, { recursive: true, force: true });
  cpSync(dist, to, { recursive: true });
  console.log(`Saved ${files(to).length} files from ${dist} to ${to}.`);
} else if (command === "diff") {
  if (!existsSync(to)) {
    console.error(`No snapshot at ${to}: run npm run snapshot first.`);
    process.exit(2);
  }
  const before = new Set(files(to));
  const after = files(dist);
  const lines: string[] = [];
  const escaping: string[] = [];
  for (const f of after) {
    if (!before.has(f)) {
      lines.push(`added: ${f}`);
      continue;
    }
    const [was, is] = [readFileSync(join(to, f)), readFileSync(join(dist, f))];
    if (was.equals(is)) continue;
    if (/\.html?$/i.test(f) && samePage(was, is)) escaping.push(f);
    else lines.push(`changed: ${f}`);
  }
  const now = new Set(after);
  for (const f of before) if (!now.has(f)) lines.push(`removed: ${f}`);
  if (escaping.length)
    lines.push(
      `Same page after parsing (${escaping.length}):`,
      ...escaping.map((f) => `  ${f}`),
    );
  console.log(
    lines.length
      ? lines.join("\n")
      : `All ${after.length} files match the snapshot.`,
  );
  process.exit(lines.length ? 1 : 0);
} else {
  console.error(
    "usage: snapshot.ts save|diff [--dist dist] [--to .trix/snapshot]",
  );
  process.exit(2);
}
