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
 * per file), 2 when there is no snapshot.
 */

import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { args } from "./measure/browser.ts";

const [command] = process.argv.slice(2);
const opts = args();
const dist = String(opts.dist ?? "dist");
const to = String(opts.to ?? ".trix/snapshot");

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
  for (const f of after)
    if (!before.has(f)) lines.push(`added: ${f}`);
    else if (!readFileSync(join(to, f)).equals(readFileSync(join(dist, f))))
      lines.push(`changed: ${f}`);
  const now = new Set(after);
  for (const f of before) if (!now.has(f)) lines.push(`removed: ${f}`);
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
