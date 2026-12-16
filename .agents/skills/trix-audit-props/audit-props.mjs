#!/usr/bin/env node
/**
 * Keeps the component library to one coherent API. The drift it looks for
 * passes every build and surfaces in the editor, among the prop suggestions:
 *
 *   - a component declaring its props in another order than the rest;
 *   - a prop several components share, explained in different words.
 *
 * Report only: each fix turns on wording or intent, and a person decides it.
 *
 *   node .agents/skills/trix-audit-props/audit-props.mjs [dir] [--json]
 *
 * `dir` defaults to src/components.
 */

import { readdirSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readComponent } from "../../../scripts/props.ts";

const RENDER_DOC = "Set `false` to output nothing.";

const given = process.argv.slice(2);
const root =
  given[0] && !given[0].startsWith("--") ? given[0] : "src/components";
const asJson = given.includes("--json");
// The default folder is read from the repo, wherever the script is run from.
const dir =
  root === "src/components"
    ? resolve(
        dirname(fileURLToPath(import.meta.url)),
        "../../../src/components",
      )
    : root;

// Sorted by code unit so the order is the same on every file system.
const astroFiles = (dir) =>
  readdirSync(dir)
    .sort()
    .flatMap((entry) => {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) return astroFiles(path);
      return extname(path) === ".astro" ? [path] : [];
    });

const audited = astroFiles(dir)
  .map((file) => ({
    label: relative(dir, file).split("\\").join("/"),
    ...readComponent(file),
  }))
  .filter((c) => c.props.length > 0);
// A union lays out each branch for its variant; the order checks skip it.
const single = audited.filter((c) => !c.multiBlock);
const multi = audited.filter((c) => c.multiBlock).map((c) => c.label);

// 1. `render`: present in every component, declared first, with the same doc.
const renderFaults = [];
const notes = [];
for (const { label, props, multiBlock } of audited) {
  const at = props.findIndex((p) => p.name === "render");
  if (at < 0) renderFaults.push([label, "no render prop"]);
  else if (at > 0 && !multiBlock)
    renderFaults.push([label, `render is #${at + 1}, not first`]);
  else if (at > 0)
    notes.push([
      label,
      `render is #${at + 1}, with props split across type declarations; check it by hand`,
    ]);
  else if (props[0].doc !== RENDER_DOC)
    renderFaults.push([
      label,
      `render's wording differs: "${props[0].doc ?? "(none)"}"`,
    ]);
}

// 2. Pairs of props found in several components: does each pair keep one
//    order? Ties are left out, one file against one too.
const pairs = new Map();
for (const { label, props } of single) {
  const names = props.map((p) => p.name).filter((n) => n !== "render");
  names.forEach((earlier, i) => {
    for (const later of names.slice(i + 1)) {
      const pair = [earlier, later].sort();
      const key = pair.join(" ");
      if (!pairs.has(key)) pairs.set(key, { pair, forward: [], backward: [] });
      const seen = pairs.get(key);
      (earlier === pair[0] ? seen.forward : seen.backward).push(label);
    }
  });
}
const conflicts = [...pairs.values()]
  // Both sides present and unequal means the larger has at least two.
  .filter(
    ({ forward: f, backward: b }) =>
      f.length && b.length && f.length !== b.length,
  )
  .map(({ pair, forward, backward }) => {
    const [usual, odd] =
      forward.length > backward.length
        ? [forward, backward]
        : [backward, forward];
    const [first, second] = usual === forward ? pair : [pair[1], pair[0]];
    return {
      pair,
      convention: `${first} before ${second}`,
      majority: usual.length,
      offenders: odd,
    };
  })
  .sort(
    (a, b) =>
      b.majority - a.majority || b.offenders.length - a.offenders.length,
  );

// 3. Tooltip form: value lists, `(default)` in the text, unbounded numbers.
const listsValues = (doc) => doc.includes("- `");
const formFindings = [
  {
    what: "tooltip spells out the values a prop can take",
    detail: "say what the choice is for; the type alone holds its values",
    test: listsValues,
  },
  {
    what: "`(default)` written on a prop with no list of values",
    detail: 'put the sentence "Defaults to `x`." in its place',
    test: (doc) => !listsValues(doc) && doc.includes("(default)"),
  },
  {
    what: "`@min` and `@max` absent from a `number` prop",
    detail:
      "`Grid` and `Overlay` bound theirs with `@min`/`@max`/`@int`; these leave the range open",
    test: (doc, type) =>
      type.replace(/\s/g, "") === "number" && !/@(min|max|int)(?!\w)/.test(doc),
  },
]
  .map(({ test, ...finding }) => ({
    ...finding,
    where: audited.flatMap(({ label, props }) =>
      props
        .filter((p) => p.doc && test(p.doc, p.type))
        .map((p) => `${label}:${p.name}`),
    ),
  }))
  .filter((f) => f.where.length);

// 4. A prop with no doc shows up blank in the editor; `class` needs none.
const missing = audited
  .map(({ label, props }) => [
    label,
    props.filter((p) => !p.doc && p.name !== "class").map((p) => p.name),
  ])
  .filter(([, names]) => names.length);

// 5. Props are unpacked in the order they are declared.
const unpackFaults = single.flatMap(({ label, props, destructured }) => {
  const declared = props.map((p) => p.name);
  const unpacked = destructured.filter((n) => declared.includes(n));
  const expected = declared.filter((n) => unpacked.includes(n));
  if (unpacked.join(",") === expected.join(",")) return [];
  const message = `declared ${expected.join(", ")} · destructured ${unpacked.join(", ")}`;
  return [[label, message]];
});

// `--json` prints these keys in this order; the notes and the list of unions
// stay in the text report.
const report = {
  renderIssues: renderFaults,
  orderConflicts: conflicts,
  styleFindings: formFindings,
  undocumented: missing,
  destructureIssues: unpackFaults,
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const divider = "─".repeat(70);
  const out = [`${audited.length} components in ${root}`, divider];
  const section = (heading, rows, none) =>
    out.push("", heading, ...(rows.length ? rows : [`  ${none}`]));

  section(
    "render placement and wording",
    [
      ...renderFaults.map(([l, m]) => `  ${l.padEnd(34)} ${m}`),
      ...notes.map(([l, m]) => `  note  ${l.padEnd(28)} ${m}`),
    ],
    "all components agree",
  );
  out.push("", "Prop pairs declared in a different order from file to file");
  if (multi.length)
    out.push(`  (unions, so not compared: ${multi.join(", ")})`);
  if (!conflicts.length) out.push("  every shared pair keeps one order");
  for (const { convention, majority, offenders } of conflicts) {
    out.push(
      `  ${convention.padEnd(30)} in ${majority} component(s), reversed by:`,
      ...offenders.map((o) => `      ${o}`),
    );
  }
  section(
    "Tooltip form (not what they say)",
    formFindings.flatMap((f) => [
      `  ${f.what}`,
      `      ${f.detail}`,
      ...f.where.map((w) => `      ${w}`),
    ]),
    "no issue",
  );
  section(
    "Props without a doc comment",
    missing.map(([l, names]) => `  ${l.padEnd(34)} ${names.join(", ")}`),
    "every prop has one",
  );
  section(
    "Unpacking order against declaring order",
    unpackFaults.flatMap(([l, m]) => [`  ${l}`, `      ${m}`]),
    "all components agree",
  );

  // A tooltip-form finding counts once however many props it lists.
  const total = Object.values(report).reduce((n, list) => n + list.length, 0);
  const noted = notes.length ? ` and ${notes.length} note(s)` : "";
  out.push(
    "",
    divider,
    `${total} finding(s)${noted}. Build status: unaffected. Where it shows: editor suggestions.`,
  );
  console.log(out.join("\n"));
  process.exitCode = total > 0 ? 1 : 0;
}
