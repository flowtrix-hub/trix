#!/usr/bin/env node
/**
 * Sorts a Webflow site's one stylesheet into the blocks it was built from.
 *
 * Webflow puts every rule for the site in one file, so whatever belongs to
 * one component lies spread out: its base styles, media queries, states and
 * pseudo-elements. A rebuild needs exactly that set, no more. Two judgements
 * stay with a person and are reported, never guessed: which rules are global
 * (resets, base type, shared utilities), and what becomes of a selector
 * that reaches into two components.
 *
 * Classes come in four kinds and only the last names a component: `w-` for
 * Webflow's widgets, `u-` for a utility convention, `is-` for a state or
 * variant, and the rest. A component's classes share a stem, the part before
 * the first `_` or, failing that, the first `-`: `hero_wrap`, `hero_inner`
 * and `hero-section` are one block. Library CSS shares the file but belongs
 * to its library, and is listed apart.
 *
 *   node .agents/skills/trix-migrate/scripts/split-css.mjs <css-file>                 # overview
 *   node .agents/skills/trix-migrate/scripts/split-css.mjs <css-file> --prefix <name> # one group
 */
import { readFileSync } from "node:fs";

const LIBRARY_GROUPS = new Set(
  "swiper lenis gsap splide lottie plyr fslightbox".split(" "),
);

const [cssPath, ...options] = process.argv.slice(2);
if (!cssPath) {
  console.error("usage: split-css.mjs <css-file> [--prefix name]");
  process.exit(1);
}
const prefixAt = options.indexOf("--prefix");
const prefix = prefixAt === -1 ? "" : (options[prefixAt + 1] ?? "");

let source;
try {
  source = readFileSync(cssPath, "utf8");
} catch (error) {
  console.error(`Can't read ${cssPath} (${error.code ?? error.message}).`);
  process.exit(1);
}

// Cuts at each `;` outside quotes and brackets: a data: URL or a font URL often carries one.
function cutAtSemicolons(text) {
  const pieces = [];
  let from = 0;
  let brackets = 0;
  let quote = "";
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "(") brackets += 1;
    else if (char === ")") brackets -= 1;
    else if (char === ";" && brackets <= 0) {
      pieces.push(text.slice(from, at));
      from = at + 1;
    }
  }
  pieces.push(text.slice(from));
  return pieces;
}

// Every style rule with the at-rules around it, outermost first.
const parsed = [];
const open = [];
let pending = "";
for (const char of source.replace(/\/\*.*?\*\//gs, "")) {
  if (char === "{") {
    let head = pending.trim();
    // @charset, @import and the like end at their own `;`; the block's head is what follows.
    if (head.startsWith("@")) head = cutAtSemicolons(head).at(-1).trim();
    open.push(head.startsWith("@") ? { atRule: head } : { selector: head });
    pending = "";
  } else if (char === "}") {
    const closed = open.pop();
    if (closed?.selector !== undefined) {
      parsed.push({
        selector: closed.selector,
        body: pending.trim(),
        chain: open
          .filter((outer) => outer.atRule)
          .map((outer) => outer.atRule),
      });
    }
    pending = "";
  } else {
    pending += char;
  }
}

const classNames = (selector) =>
  Array.from(
    selector.matchAll(/\.(?<name>[A-Za-z_][\w-]*)/g),
    (match) => match.groups.name,
  );
const namesComponent = (name) => !/^(w-|u-|is-)/.test(name);
function stem(name) {
  const cut = name.includes("_") ? name.indexOf("_") : name.indexOf("-");
  return (cut === -1 ? name : name.slice(0, cut)).toLowerCase() || "_";
}

// Rules in source order, each at-rule block opened and closed as the chain
// changes, so the cascade and every nested query survive the paste.
function asCss(list) {
  const lines = [];
  let chain = [];
  const closeDownTo = (level) => {
    while (chain.length > level) {
      chain = chain.slice(0, -1);
      lines.push(`${"  ".repeat(chain.length)}}`);
    }
  };
  for (const rule of list) {
    let shared = 0;
    while (shared < chain.length && chain[shared] === rule.chain[shared]) {
      shared += 1;
    }
    closeDownTo(shared);
    for (const head of rule.chain.slice(shared)) {
      lines.push(`${"  ".repeat(chain.length)}${head} {`);
      chain = [...chain, head];
    }
    const pad = "  ".repeat(chain.length);
    lines.push(`${pad}${rule.selector} {`);
    for (const piece of cutAtSemicolons(rule.body)) {
      if (piece.trim()) lines.push(`${pad}  ${piece.trim()};`);
    }
    lines.push(`${pad}}`);
  }
  closeDownTo(0);
  return lines.join("\n");
}

function groupReport() {
  const wanted = prefix.toLowerCase();
  const own = [];
  const crossing = [];
  for (const rule of parsed) {
    const names = classNames(rule.selector);
    const parts = names.filter(namesComponent);
    // A u- family is asked for by its name: --prefix eyebrow takes u-eyebrow-*.
    const matches =
      parts.some((name) => stem(name) === wanted) ||
      names.some(
        (name) => name.startsWith("u-") && stem(name.slice(2)) === wanted,
      );
    if (!matches) continue;
    const others = [...new Set(parts.map(stem))].filter(
      (group) => group !== wanted,
    );
    if (others.length === 0) own.push(rule);
    else crossing.push({ ...rule, others });
  }
  if (own.length + crossing.length === 0) {
    console.error(`No rules found for "${prefix}".`);
    process.exit(1);
  }

  const out = [
    `/* ${prefix}: ${own.length} rule(s) that no other group uses */`,
  ];
  if (own.length > 0) out.push(asCss(own));
  if (crossing.length > 0) {
    const touched = new Set(crossing.flatMap((rule) => rule.others));
    out.push(
      "",
      `/* ${crossing.length} rule(s) also touch: ${[...touched].join(", ")}`,
      "   each one moves to one side, is copied to both, or goes to src/styles/base.css */",
      asCss(crossing),
    );
  }
  return out;
}

function overviewReport() {
  const byGroup = new Map();
  const utilityHits = [];
  let elementOnly = 0;
  for (const { selector } of parsed) {
    const names = classNames(selector);
    // Compiled variants wrap utilities in :where(.w-variant-…), so they are counted by name only.
    const utility = names.filter((name) => name.startsWith("u-"));
    const parts = names.filter(namesComponent);
    if (utility.length > 0) utilityHits.push(...utility);
    else if (parts.length === 0) elementOnly += 1;
    else {
      const stems = new Set(parts.map(stem));
      for (const group of stems) {
        const tally = byGroup.get(group) ?? {
          rules: 0,
          classes: new Set(),
          shared: 0,
        };
        byGroup.set(group, tally);
        tally.rules += 1;
        if (stems.size > 1) tally.shared += 1;
        for (const part of parts) {
          if (stem(part) === group) tally.classes.add(part);
        }
      }
    }
  }

  const ownGroups = [...byGroup].filter(([name]) => !LIBRARY_GROUPS.has(name));
  const libraryGroups = [...byGroup].filter(([name]) =>
    LIBRARY_GROUPS.has(name),
  );
  const out = [
    `${parsed.length} rules · ${ownGroups.length} component groups · ${elementOnly} element-only · ${utilityHits.length} utility`,
  ];
  if (utilityHits.length > 0) {
    const frequency = new Map();
    for (const name of utilityHits) {
      frequency.set(name, (frequency.get(name) ?? 0) + 1);
    }
    const commonest = [...frequency]
      .sort(([, x], [, y]) => y - x)
      .slice(0, 6)
      .map(([name, n]) => `${name} ×${n}`);
    out.push(
      `utilities: ${frequency.size} distinct — ${commonest.join(", ")}`,
      "  (u-* classes come from a Webflow utility convention and mostly turn into Trix components or utilities, so little of their CSS carries over)",
    );
  }

  const left = (value, width) => String(value).padEnd(width);
  const right = (value, width) => String(value).padStart(width);
  out.push(
    "",
    `${left("GROUP", 22)}${right("RULES", 6)}  CLASSES  SHARED SELECTORS`,
  );
  ownGroups.sort(([, x], [, y]) => y.rules - x.rules);
  for (const [name, { rules, classes, shared }] of ownGroups) {
    out.push(
      left(name, 22) +
        right(rules, 6) +
        right(classes.size, 9) +
        right(shared, 9),
    );
  }

  if (libraryGroups.length > 0) {
    out.push(
      "",
      "LIBRARY CSS — third-party rules, kept out of the component split",
      ...libraryGroups.map(
        ([name, { rules }]) => `  ${left(name, 20)} ${rules} rules`,
      ),
    );
  }

  out.push(
    "",
    "SHARED SELECTORS counts rules whose selector reaches into more than one group.",
    "Each of those waits on a person's call before anything moves.",
    "--prefix <group> prints a single group's rules.",
  );
  return out;
}

const report = prefix ? groupReport() : overviewReport();
process.stdout.write(`${report.join("\n")}\n`);
