#!/usr/bin/env node
/**
 * Checks the conventions in TRIX.md that a reviewer would otherwise have to
 * catch by eye. Runs in `npm run check` and CI.
 *
 *   1. Media queries use the breakpoint tokens, nothing else.
 *   2. Every `var(--token)` refers to a token that exists somewhere.
 *   3. Lengths are not written in px (1px hairlines in visually-hidden
 *      patterns excepted).
 *
 *   A media query or px length the owner keeps from the source on purpose
 *   passes 1 and 3 with `/* kept from the source — why *\/` on its line,
 *   and is listed, not failed.
 *   4. Every theme's text roles meet WCAG AA contrast against what they sit
 *      on — 4.5:1, or 3:1 for the heading accent, which is only used in
 *      headings (large text).
 *   5. Behaviour is our own code: no package imported in src/ but the ones
 *      Trix uses or `package.json` → `trix.allow` names, no `<script src>`
 *      from another site, no Finsweet `fs-` attribute.
 *   6. Tables are tables: no ARIA table role (`role="row"`, `role="cell"`…)
 *      on anything but a table element.
 *   7. A font's licence and its notice travel with its files.
 *   8. No HTML props: `set:html` takes slot HTML, never a prop's value, so
 *      CMS copy stays plain text (TRIX.md → CMS-ready).
 *   9. No hardcoded copy: a text node, or a string the markup prints, of
 *      three or more words in a content, section or global component is a
 *      prop's default, not markup (an error while `CMS_READY` is on, a
 *      warning otherwise).
 *
 *  10. No repeated CSS: the same block of three or more declarations in three
 *      components, or the same class role (`_badge`, or BEM `__badge`) in
 *      three content or section components, is a warning to share it or compare the rules.
 *
 * 11. Every prop of a content, section or global component has a one-line doc
 *      comment, which the CMS import guide reads; a `Pick` is read from the
 *      component it picks from.
 *
 *   The CMS-ready rules fail the run while `CMS_READY` is true in
 *   src/consts.ts, and only print as warnings while it is false or unset.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildModel,
  resolveColor,
  toPx,
  type Rgba,
} from "../src/utils/tokens.ts";
import { readComponent } from "./props.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory()
      ? files(p)
      : /\.(css|astro|ts)$/.test(p)
        ? [p]
        : [];
  });

const sources = files(join(root, "src")).map((p) => ({
  path: relative(root, p).split("\\").join("/"),
  text: readFileSync(p, "utf8"),
}));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const model = buildModel(
  read("src/styles/tokens.css"),
  read("src/styles/themes.css"),
);
const exists = (p: string) => {
  try {
    statSync(join(root, p));
    return true;
  } catch {
    return false;
  }
};
const problems: string[] = [];
// CMS-ready rules: errors while the site is CMS-ready, warnings otherwise.
const warnings: string[] = [];
const cmsReady =
  /export const CMS_READY\b[^=]*=\s*(true|false)/.exec(
    exists("src/consts.ts") ? read("src/consts.ts") : "",
  )?.[1] === "true";
const cmsProblem = (line: string) =>
  (cmsReady ? problems : warnings).push(line);
const lineOf = (text: string, index: number) =>
  text.slice(0, index).split("\n").length;
const kept: string[] = [];
const keptMark = /\/\*\s*kept from the source\b/;
const lineAt = (text: string, index: number) =>
  text.split("\n")[lineOf(text, index) - 1];

// 1. Breakpoints
const allowed = new Set(model.breakpoints.map((b) => toPx(b.value)));
for (const { path, text } of sources) {
  for (const m of text.matchAll(
    /@media[^{]*?\(\s*(?:width\s*[<>]=?|min-width:|max-width:)\s*([\d.]+(?:rem|em|px))/g,
  )) {
    if (allowed.has(toPx(m[1]))) continue;
    if (keptMark.test(lineAt(text, m.index)))
      kept.push(`${path}:${lineOf(text, m.index)}  media query at ${m[1]}`);
    else {
      problems.push(
        `${path}:${lineOf(text, m.index)}  media query at ${m[1]} — use a breakpoint token (${model.breakpoints.map((b) => b.value).join(", ")})`,
      );
    }
  }
}

// 2. Undefined tokens
const defined = new Set<string>();
for (const { text } of sources) {
  for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  for (const m of text.matchAll(/cssVariable\s*=\s*"(--[\w-]+)"/g))
    defined.add(m[1]);
}
for (const m of read("astro.config.mjs").matchAll(
  /cssVariable:\s*"(--[\w-]+)"/g,
))
  defined.add(m[1]);
for (const { path, text } of sources) {
  if (!/\.(css|astro)$/.test(path)) continue;
  for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
    const hasFallback = m[2] === ",";
    if (!defined.has(m[1]) && !hasFallback && !m[1].startsWith("--_")) {
      problems.push(
        `${path}:${lineOf(text, m.index)}  ${m[1]} is not defined anywhere`,
      );
    }
  }
}

// The attributes of an opening tag, up to its `>`: quoted values and two levels
// of `{…}` are stepped over, so a `>` in them (`set:html={a > b}`) does not end
// the tag, nor does `define:vars={{ id }}`. `openTag` is the pattern of an
// opening tag that has a body: one ending in `/>` is self-closing and has none.
const attrs = String.raw`(?:[^>"'{]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*`;
const openTag = (name: string) => `<${name}\\b${attrs}(?<!\\/)>`;
const styleBlock = new RegExp(`${openTag("style")}([\\s\\S]*?)</style>`, "g");

// 3. px lengths
for (const { path, text } of sources) {
  if (!/\.(css|astro)$/.test(path) || path.includes("generated")) continue;
  // Comments may mention px (a WCAG target size, a design note): skip them.
  const css = (
    path.endsWith(".astro")
      ? [...text.matchAll(styleBlock)].map((m) => m[1]).join("\n")
      : text
  )
    .split("\n")
    .map((line) => (keptMark.test(line) ? "" : line))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const px = /(?<![\w-])(\d*\.?\d+)px\b/g;
  for (const m of css.matchAll(px)) {
    if (m[1] === "1" || m[1] === "0") continue;
    problems.push(
      `${path}  ${m[0]} — use rem (or em for text-relative lengths), or keep the source's value with /* kept from the source — why */ on its line`,
    );
  }
  for (const [i, line] of text.split("\n").entries())
    if (keptMark.test(line))
      for (const m of line.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(px))
        if (m[1] !== "1" && m[1] !== "0")
          kept.push(`${path}:${i + 1}  ${m[0]}`);
}

// 4. Contrast
const channel = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]: Rgba) =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
/** A translucent color as it renders over an opaque one. */
const over = (top: Rgba, under: Rgba): Rgba => [
  ...([0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])) as [
    number,
    number,
    number,
  ]),
  1,
];
const ratio = (a: Rgba, b: Rgba) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// Page text, plus every role pair a theme defines: `--X-text…` on
// `--X-background…` (button, button-2, tag, and any a project adds).
const roles = new Set(model.themes.flatMap((t) => [...t.tokens.keys()]));
const pairs: [text: string, surface: string, min: number][] = [
  ["text", "background", 4.5],
  ["text-2", "background", 4.5],
  ["link-text", "background", 4.5],
  ["heading-accent", "background", 3],
  ...[...roles].flatMap((name): [string, string, number][] => {
    const m = name.match(/^(.+)-text(-.+)?$/);
    const surface = m && `${m[1]}-background${m[2] ?? ""}`;
    return surface && roles.has(surface) ? [[name, surface, 4.5]] : [];
  }),
];
// An owner can keep a failing pair on purpose (a migration that must match
// its source): `--text-2: …; /* contrast: accepted — why */` on that line,
// in that theme. It is reported, not failed.
const themesCss = read("src/styles/themes.css");
const accepted = (selector: string, token: string) => {
  // The block this theme's selector list starts — not a later mention of
  // it inside another rule's selector.
  const head = new RegExp(
    `(?:^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[,{]`,
    "m",
  ).exec(themesCss);
  if (!head) return false;
  const start = themesCss.indexOf("{", head.index);
  const block = themesCss.slice(start, themesCss.indexOf("}", start));
  return new RegExp(`--${token}:[^;]*;[ \\t]*/\\*[^*]*contrast: accepted`).test(
    block,
  );
};
const notes: string[] = [];
for (const theme of model.themes) {
  const scope = [theme.tokens, model.byName];
  const page = resolveColor("var(--background)", scope);
  if (!page) continue;
  for (const [text, surface, min] of pairs) {
    const fg = resolveColor(`var(--${text})`, scope);
    const bg = resolveColor(`var(--${surface})`, scope);
    if (!fg || !bg) continue;
    const base = over(bg, over(page, [1, 1, 1, 1]));
    const r = ratio(over(fg, base), base);
    if (r >= min) continue;
    const line = `theme-${theme.name}: --${text} on --${surface} is ${r.toFixed(2)}:1, needs ${min}:1`;
    if (accepted(theme.selectors[0], text))
      notes.push(`${line} (accepted in themes.css)`);
    else problems.push(`src/styles/themes.css  ${line}`);
  }
}

// 5. Our own code (TRIX.md → Behaviour: our own code)
// @portabletext/to-html renders a CMS's rich text at build (cmsLoader), never in the browser.
// parse5 reads slot HTML at build (src/utils/slots.ts), never in the browser.
const trixUses =
  /^(?:astro(?:$|[:/])|@astrojs\/|node:|@phosphor-icons\/core$|@c15t\/|@portabletext\/to-html$|parse5$)/;
const allowed5 = new Set(
  Object.keys(JSON.parse(read("package.json")).trix?.allow ?? {}),
);
const packageOf = (specifier: string) =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");
const why =
  "build it with HTML, CSS or the component's own script, or allow it in package.json → trix.allow with the reason (TRIX.md → Behaviour: our own code)";
for (const { path, text } of sources) {
  if (path.endsWith(".css")) continue;
  // `from "x"`, `import "x"`, `import("x")` — not relative, not `@/`, and
  // not the word in a string (`["from", …]`) or a method (`Array.from("x")`).
  for (const m of text.matchAll(
    /(?<![@\w"'`.])(?:from|import)\s*\(?\s*["']((?:[^"'.@/~]|@[^"'/]+\/)[^"']*)["']/g,
  )) {
    const name = m[1].includes("://") ? m[1] : packageOf(m[1]);
    if (trixUses.test(name) || trixUses.test(m[1]) || allowed5.has(name))
      continue;
    problems.push(`${path}:${lineOf(text, m.index)}  imports ${name} — ${why}`);
  }
  if (!path.endsWith(".astro")) continue;
  for (const m of text.matchAll(
    /<script\b[^>]*\bsrc\s*=\s*[{"'`]*\s*((?:https?:)?\/\/([^/"'`}\s>]+)[^"'`}\s>]*)/gi,
  )) {
    // A service the owner chose and allowed by host — a required consent platform.
    if (allowed5.has(m[2])) continue;
    problems.push(
      `${path}:${lineOf(text, m.index)}  loads ${m[1]} — a service goes through /trix-consent, or its host is allowed in package.json → trix.allow with the reason; behaviour is our own code (TRIX.md → Behaviour: our own code)`,
    );
  }
  // An owner who keeps Finsweet allows its package, as any other library.
  if (allowed5.has("@finsweet/attributes")) continue;
  // Attribute names only: a value (`class="fs-lg"`), an expression or prose
  // that names one is not Finsweet running. Values are blanked to equal
  // length so each match keeps its line.
  for (const tag of text.matchAll(/<[A-Za-z][^>]*>/g)) {
    const names = tag[0].replace(/"[^"]*"|'[^']*'|\{[^{}]*\}/g, (v) =>
      " ".repeat(v.length),
    );
    for (const m of names.matchAll(/\s(fs-[a-z][\w-]*)(?=[\s=>/])/g))
      problems.push(
        `${path}:${lineOf(text, tag.index + m.index)}  ${m[1]} is a Finsweet attribute — rebuild it in the component, or allow @finsweet/attributes in package.json → trix.allow with the reason (TRIX.md → Behaviour: our own code)`,
      );
  }
}

// 6. Real tables (TRIX.md → Building a page). A `div` dressed as a table with
// roles is the giveaway; `grid` and `gridcell` belong to interactive widgets.
for (const { path, text } of sources) {
  if (!path.endsWith(".astro")) continue;
  for (const m of text.matchAll(
    /<(?!(?:table|thead|tbody|tfoot|tr|th|td)\b)[\w.-]+\b[^>]*?\srole\s*=\s*["'`{]*(table|rowgroup|row|columnheader|rowheader|cell)["'`}]/g,
  ))
    problems.push(
      `${path}:${lineOf(text, m.index)}  role="${m[1]}" fakes a table — use <table>, <tr>, <th scope> and <td> (TRIX.md → Building a page)`,
    );
}

// 7. Third-party notices. A font's licence travels with its files: every
// folder in src/assets/fonts/ holds its licence and has its section in
// THIRD-PARTY-NOTICES.md, and every file the notices point at exists. A
// font swapped for another leaves neither a stale section nor a font with none.
const NOTICES = "THIRD-PARTY-NOTICES.md";
const notices = exists(NOTICES) ? read(NOTICES) : "";
const fontDirs = exists("src/assets/fonts")
  ? readdirSync(join(root, "src/assets/fonts")).filter((d) =>
      statSync(join(root, "src/assets/fonts", d)).isDirectory(),
    )
  : [];
for (const dir of fontDirs) {
  const path = `src/assets/fonts/${dir}/`;
  if (
    !readdirSync(join(root, path)).some((f) =>
      /^(licen[cs]e|ofl|copying)/i.test(f),
    )
  )
    problems.push(
      `${path}  holds no licence file — add the font's own (OFL.txt, LICENSE) beside its files`,
    );
  if (!notices.includes(path))
    problems.push(
      `${path}  has no section in ${NOTICES} — name the font, its licence and its licence file there`,
    );
}
for (const m of notices.matchAll(
  /\]\((?!https?:|#)([^)\s]+)\)|`((?:src|public)\/[^`\s]+)`/g,
)) {
  const target = (m[1] ?? m[2]).replace(/[#?].*$/, "");
  if (!exists(target))
    problems.push(
      `${NOTICES}:${lineOf(notices, m.index)}  points at ${target}, which doesn't exist — update or remove that section`,
    );
}

// The index after the brace that closes an expression opened just before
// `from`: it can hold `${…}` or an object.
const exprEnd = (text: string, from: number) => {
  let depth = 1;
  let end = from;
  for (; end < text.length && depth; end++)
    depth += text[end] === "{" ? 1 : text[end] === "}" ? -1 : 0;
  return end;
};

// 8. No HTML props (TRIX.md → CMS-ready, rule 3). A name is tainted when it is
// a local unpacked from `Astro.props` (the right side of `key: local`, typed
// or not), the first parameter of a callback handed to a method of a tainted
// name (`items.map((item) => …)`; `reduce` also its second), or a `const`
// built from a tainted name or from `Astro.props`, unless it is built from
// `slotContent(` or `Astro.slots.render(`: that is slot HTML, though a prop in
// its condition (`render ? await slotContent(Astro.slots) : ""`) does not
// change that, and so is a `const` built from that. A prop as one of its
// values (`heading || await slotContent(Astro.slots)`) does taint it. A
// `set:html` that names a tainted name is a finding. Exempt: `<RichText
// set:html>` and a `<Fragment set:html>` directly inside `<RichText>` (rule
// 3's rich-text exception), and `<script>`, `<style>` and `<svg>`, which carry
// code and drawings, never copy.
const topLevel = (list: string) => {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (const [i, c] of [...list].entries()) {
    if ("{[(".includes(c)) depth++;
    else if ("}])".includes(c)) depth--;
    else if (c === "," && !depth) {
      parts.push(list.slice(from, i));
      from = i + 1;
    }
  }
  return [...parts, list.slice(from)];
};
for (const { path, text } of sources) {
  if (!/^src\/components\/.*\.astro$/.test(path)) continue;
  const [, frontmatter = "", markup = ""] =
    /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];
  const markupAt = text.length - markup.length;
  const tainted = new Set<string>();
  // The locals of a destructure's entries (`key: local`, `...rest`).
  const unpack = (list: string) => {
    for (const entry of topLevel(list)) {
      const local = /^\s*(?:\.\.\.)?\s*(?:[\w$]+\s*:\s*)?([\w$]+)/.exec(entry);
      if (local) tainted.add(local[1]);
    }
  };
  for (const m of frontmatter.matchAll(/\}\s*(?::[^=]+)?=\s*Astro\.props\b/g)) {
    let depth = 0;
    let open = m.index;
    for (; open >= 0; open--) {
      if (frontmatter[open] === "}") depth++;
      else if (frontmatter[open] === "{" && !--depth) break;
    }
    unpack(frontmatter.slice(open + 1, m.index));
  }
  const hasName = (code: string, n: string) =>
    new RegExp(`(?<![\\w$.])${n.replace(/\$/g, "\\$")}(?![\\w$])`).test(code);
  const names = (code: string) =>
    /(?<![\w$.])Astro\.props\b/.test(code)
      ? "Astro.props"
      : [...tainted].find((n) => hasName(code, n));
  const slotHtml = new Set<string>();
  const slotty = /slotContent\(|Astro\.slots\.render\(/;
  // What a `const` takes as its value: a condition (before a lone `?`, or
  // before the last `&&`) only decides, so a prop there is not copied in; a string is not a name.
  const valued = (raw: string) => {
    const code = raw.replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, '""');
    const ask = /(?<!\?)\?(?![?.])/.exec(code);
    const and = code.lastIndexOf("&&");
    return code.slice(ask ? ask.index + 1 : and < 0 ? 0 : and + 2);
  };
  // The start of the call chain that ends at `at` (`items.filter(f).map`).
  const chainStart = (code: string, at: number) => {
    let i = at;
    for (;;) {
      if (")]".includes(code[i - 1])) {
        let depth = 0;
        do {
          const c = code[--i];
          depth += ")]".includes(c) ? 1 : "([".includes(c) ? -1 : 0;
        } while (depth);
      }
      const word = /[\w$]+\??$/.exec(code.slice(0, i));
      if (!word) return i;
      i -= word[0].length;
      if (code[i - 1] !== ".") return i;
      i--;
    }
  };
  const all = frontmatter + "\n" + markup;
  for (let size = -1; size !== tainted.size + slotHtml.size;) {
    size = tainted.size + slotHtml.size;
    for (const m of all.matchAll(
      /\b(?:const|let)\s+([\w$]+)\s*(?::[^=]+)?=\s*([\s\S]*?);\s*(?:\n|$)/g,
    )) {
      // ponytail: a const built from `slotContent(…)` is slot HTML unless a
      // prop is one of its values (`a || await slotContent(…)`); one built
      // from slot HTML counts as slot HTML, whatever else it names. A helper
      // function that returns a prop is not traced; a finer reading needs a
      // real parser. A prop used as a key into a local table (`icons[row.kind]`,
      // `const glyph = icons[kind]`) taints the result, so `set:html` on it is
      // named: pass the markup in a slot, or keep the table value under a name
      // the prop does not feed.
      if (slotty.test(m[2])) {
        if (names(valued(m[2]))) tainted.add(m[1]);
        else slotHtml.add(m[1]);
      } else if ([...slotHtml].some((n) => hasName(m[2], n)))
        slotHtml.add(m[1]);
      else if (names(m[2])) tainted.add(m[1]);
    }
    // The item of a callback handed to a method of a tainted chain
    // (`items.map((item) => …)`, `({ answer }) => …`, `([key, value]) => …`,
    // `(card: Card) => …`) is tainted too: its first parameter, and the second
    // of `reduce`/`reduceRight`.
    // ponytail: names are file-wide, not scoped; one name reused for a prop
    // and for slot HTML is read as the prop. `Array.from(items, (x) => …)`
    // takes its callback as a second argument and is not followed.
    for (const m of all.matchAll(
      /\.([\w$]+)\(\s*(?:async\s+)?(?:\(([^()]*)\)|([\w$]+))\s*=>/g,
    )) {
      if (!names(all.slice(chainStart(all, m.index), m.index))) continue;
      const params = topLevel(m[2] ?? m[3]).map((p) => p.trim());
      for (const p of params.slice(0, m[1].startsWith("reduce") ? 2 : 1))
        if ("{[".includes(p[0])) {
          // Up to the bracket that closes the first, so `: Type` is left out.
          let depth = 0;
          let close = 1;
          for (; close < p.length; close++) {
            if ("{[(".includes(p[close])) depth++;
            else if ("}])".includes(p[close]) && !depth--) break;
          }
          unpack(p.slice(1, close));
        } else unpack(p.replace(/:[\s\S]*/, ""));
    }
  }
  for (const m of markup.matchAll(/set:html=\{/g)) {
    const end = exprEnd(markup, m.index + m[0].length);
    const name = names(markup.slice(m.index + m[0].length, end - 1));
    if (!name) continue;
    const at = markupAt + m.index;
    const tagStart = text.lastIndexOf("<", at);
    const tag = /^<([\w.:-]+)/.exec(text.slice(tagStart))?.[1];
    if (
      tag === "RichText" ||
      /^(script|style|svg)$/.test(tag ?? "") ||
      (tag === "Fragment" &&
        /<RichText\b[^>]*>\s*$/.test(text.slice(0, tagStart)))
    )
      continue;
    cmsProblem(
      `${path}:${lineOf(text, at)}  set:html takes the prop "${name}" — copy is plain text; markup goes in a slot (TRIX.md → CMS-ready, rule 3)`,
    );
  }
}

// 9. No hardcoded copy (TRIX.md → CMS-ready, rule 1). A text node, or a string
// the markup prints, of three or more words, outside `aria-hidden="true"` and
// `role="img"`, is copy that belongs in a prop. A word holds a letter or a
// digit: a number counts toward the three, and alone is never copy. The
// frontmatter, `<script>`, `<style>` and comments are blanked to spaces
// first, so lines stay true. The code in a `{…}` expression is blanked too, so
// a `{prop}` is not text, but each string in it keeps its words and is read on
// its own (`{open ? "Close menu" : "Open menu"}` is two labels), and the text
// around it is one node; a string compared with `===`, `!==`, `==` or `!=` is
// code. An expression that holds a tag (`{render && (<p>…</p>)}`, a `.map(…)`
// callback, a fragment) is code before its first tag, after its last `>` and
// between its top-level elements, and the markup inside them is read, its own
// `{…}` the same way. An error while `CMS_READY` is on, a warning otherwise;
// the demo's own components are not CMS content.
// ponytail: the first `<` and last `>` of an expression bound the markup, so a
// comparison before a tag (`a <b`) or a `>` after one reads as markup; a real
// parser would not. Every other string in an expression's code is read, not
// only one the markup prints (`{tags.includes("very long tag name") && …}`, a
// class list built in a `.map(…)` callback); move a string that is code, such
// as a class list or a lookup key, into the frontmatter. A tag is read with two
// levels of `{…}` in its attributes (`<Card icon={<Icon label={x} />}>`);
// three (`icon={<A x={<B y={<C />} />} />}`) cut the tag short: move the inner
// expression into a frontmatter const.
const blank = (s: string) => s.replace(/[^\n]/g, " ");
// A string keeps its words between two NULs; `${…}` is blanked, a quote
// becomes `’` (so "Let's" stays one word) and `<>{}$\` spaces, so a tag around
// it still matches. A `//` comment is code.
const code = (s: string) =>
  s.replace(
    /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1|\/\/[^\n]*|[^\n]/g,
    (m, q, str, at) =>
      !q ||
      /[=!]=\s*$/.test(s.slice(0, at)) ||
      /^\s*[=!]=/.test(s.slice(at + m.length))
        ? blank(m)
        : `\0${str
            .replace(/\$\{[^}]*\}/g, blank)
            .replace(/["'`]/g, "’")
            .replace(/[<>{}$\\]/g, " ")}\0`,
  );
// A tag, the fragment's `<>` and `</>` among them, past two levels of `{…}`
// in its attributes (`<Card icon={<Icon label={x} />}>`).
const element = new RegExp(`<(\\/?)([A-Za-z][\\w.:-]*|(?=>))(${attrs})>`, "g");
const voids =
  /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const tagOrComment = new RegExp(
  String.raw`<[A-Za-z]${attrs}>|/\*[\s\S]*?\*/`,
  "g",
);
const strip = (t: string, from: number, to: number): string => {
  for (let i = t.indexOf("{", from); i >= 0 && i < to; i = t.indexOf("{", i)) {
    const end = exprEnd(t, i + 1);
    // A comment, not a `/*` in a tag's attribute (`accept="image/*"`).
    const body = t
      .slice(i, end)
      .replace(tagOrComment, (m) => (m[0] === "/" ? blank(m) : m));
    const first = body.search(/<[A-Za-z>]/);
    const last = body.lastIndexOf(">");
    if (first < 0 || last < first) {
      t = t.slice(0, i) + code(body) + t.slice(end);
    } else {
      // Its braces stay, so a tag that holds it in an attribute still ends at
      // its own `>`.
      const close = body.endsWith("}") ? 1 : 0;
      t =
        t.slice(0, i) +
        "{" +
        code(body.slice(1, first)) +
        body.slice(first, last + 1) +
        code(body.slice(last + 1, body.length - close)) +
        "}".repeat(close) +
        t.slice(end);
      t = strip(t, i + first, i + last + 1);
      let depth = 0;
      let gap = i + first;
      for (const m of t.slice(i + first, i + last + 1).matchAll(element)) {
        const at = i + first + m.index;
        if (!depth) t = t.slice(0, gap) + code(t.slice(gap, at)) + t.slice(at);
        depth += m[1] ? -1 : voids.test(m[2]) || m[3].endsWith("/") ? 0 : 1;
        gap = at + m[0].length;
      }
      // After the last tag, when the span ends at an arrow's `>`.
      if (!depth)
        t =
          t.slice(0, gap) +
          code(t.slice(gap, i + last + 1)) +
          t.slice(i + last + 1);
    }
    i = end;
  }
  return t;
};
const isDemo = (path: string) =>
  /\/(StyleGuide\w*|ComponentGallery)\.astro$/.test(path);
const WORD = /[\p{L}\p{N}]/u;
const hidden =
  /\b(aria-hidden\s*=\s*(["']true["']|\{\s*true\s*\})|role\s*=\s*["']img["'])/;
for (const { path, text: source } of sources) {
  if (
    !/^src\/components\/(content|section|global)\/.*\.astro$/.test(path) ||
    isDemo(path)
  )
    continue;
  let text = source
    .replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n/, blank)
    .replace(
      new RegExp(
        `<!--[\\s\\S]*?-->|${openTag("(script|style)")}[\\s\\S]*?</\\1>`,
        "g",
      ),
      blank,
    );
  text = strip(text, 0, text.length);
  // ponytail: a tag walker, not a parser; an unclosed tag pops to its match.
  const stack: { name: string; skip: boolean }[] = [];
  let from = 0;
  const read = (to: number) => {
    // The text around the strings is one node, each string (between NULs)
    // another; each part keeps its offset in `text`.
    const node = text.slice(from, to);
    const parts: [number, string][] = [
      [from, node.replace(/\0[^\0]*\0/g, blank)],
    ];
    for (const m of node.matchAll(/\0([^\0]*)\0/g))
      parts.push([from + m.index + 1, m[1]]);
    for (const [at, part] of parts) {
      // Each word as the source writes it: `code()` turned its quotes to `’`.
      const words = [...part.matchAll(/\S+/g)]
        .filter(([w]) => WORD.test(w) && !/^&#?\w+;$/.test(w))
        .map((w) => source.slice(at + w.index, at + w.index + w[0].length));
      if (words.length >= 3 && !stack.at(-1)?.skip)
        cmsProblem(
          `${path}:${lineOf(text, at + part.search(/\S/))}  hardcoded copy "${words.join(" ").replace(/[{}]/g, "").slice(0, 40)}" — make it a prop whose default is this text (TRIX.md → CMS-ready, rule 1)`,
        );
    }
  };
  for (const m of text.matchAll(element)) {
    read(m.index);
    from = m.index + m[0].length;
    const [, close, name, attrs] = m;
    if (close) {
      const open = stack.findLastIndex((e) => e.name === name);
      if (open >= 0) stack.length = open;
    } else if (!voids.test(name) && !attrs.endsWith("/"))
      stack.push({
        name,
        skip:
          !!stack.at(-1)?.skip ||
          hidden.test(source.slice(m.index, m.index + m[0].length)),
      });
  }
  read(text.length);
}

// 10. Repeated CSS (TRIX.md → CMS-ready). A warning, never an error.
// (a) A rule's own declarations (nested blocks left out; `@property` and
// `@keyframes` left out; the demo's components too) of three or more,
// the same in three components once the property is lowercased, the spacing
// collapsed and the order ignored. (b) A class role, the part after the
// family's `_` or BEM `__` (`price_badge`, `hero__badge` → `_badge`; `_wrap` and
// `__wrap` excepted) with a `--modifier` dropped (`hero__badge--on` → `_badge`;
// hyphens inside the role stay), in three content or section components: only
// their rules can say whether it is a copy.
// ponytail: a brace-depth walker, not a CSS parser; a `;` inside a url() splits.
const blocks = new Map<string, Set<string>>();
const cssRoles = new Map<string, Set<string>>();
for (const { path, text } of sources) {
  if (!/^src\/components\/.*\.astro$/.test(path) || isDemo(path)) continue;
  const inLibrary = /^src\/components\/(content|section)\//.test(path);
  for (const [, css] of text.matchAll(styleBlock)) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const own: string[][] = [[]];
    const heads: string[] = [];
    let buf = "";
    const decl = () => {
      const i = buf.indexOf(":");
      if (i > 0)
        own.at(-1)!.push(
          `${buf.slice(0, i).trim().toLowerCase()}:${buf
            .slice(i + 1)
            .trim()
            .replace(/\s+/g, " ")}`,
        );
      buf = "";
    };
    for (const c of clean) {
      if (c === ";") decl();
      else if (c === "{") {
        heads.push(buf.trim());
        buf = "";
        own.push([]);
      } else if (c === "}") {
        decl();
        const rule = own.pop() ?? [];
        const head = heads.pop() ?? "";
        // `@property` bodies and `@keyframes` steps are the same everywhere.
        if (
          rule.length >= 3 &&
          !/^@property\b/.test(head) &&
          !heads.some((h) => /^@(-\w+-)?keyframes\b/.test(h))
        ) {
          const key = rule.sort().join(";");
          blocks.set(key, (blocks.get(key) ?? new Set()).add(path));
        }
      } else buf += c;
    }
    if (inLibrary)
      for (const [, name] of clean.matchAll(
        /\.[a-z][a-z0-9-]*__?([a-z][a-z0-9]*(?:-[a-z0-9]+)*)/g,
      ))
        if (name !== "wrap")
          cssRoles.set(
            `_${name}`,
            (cssRoles.get(`_${name}`) ?? new Set()).add(path),
          );
  }
}
const list = (set: Set<string>) => [...set].sort().join(", ");
for (const paths of blocks.values())
  if (paths.size >= 3)
    warnings.push(
      `same declarations in ${list(paths)} — make it one component or a variant (TRIX.md → Variants over new components)`,
    );
for (const [role, paths] of cssRoles)
  if (paths.size >= 3)
    warnings.push(
      `${role} in ${list(paths)} — compare their rules; a shared part becomes a library component or a variant, a look-alike stays`,
    );

// 11. Prop docs (TRIX.md → CMS-ready). A prop or item field with no doc comment
// tells the CMS import guide nothing about what it holds; `class` explains
// itself, as it does to audit-props. An item type the reader couldn't read has
// fields nobody checked, so it is named too.
const noDoc =
  "has no doc comment — one line on what it holds; the CMS import guide reads it";
for (const { path } of sources) {
  if (!/^src\/components\/(content|section|global)\/.*\.astro$/.test(path))
    continue;
  const { props, items } = readComponent(join(root, path));
  for (const { name, doc } of props)
    if (doc === null && name !== "class")
      cmsProblem(`${path}  prop "${name}" ${noDoc}`);
  for (const item of items) {
    // The reader names an unnamed type after its prop: `items: { … }`.
    const prop = /^(\w+): \{ … \}$/.exec(item.name)?.[1];
    // That prop, or field, holds a list of them, or one.
    const list = [...props, ...items.flatMap((i) => i.fields)].some(
      (p) =>
        p.name === prop &&
        p.types.some((t) => /\[\]|\b(?:Readonly)?Array</.test(t)),
    );
    const subject = prop
      ? `the item type of "${prop}"`
      : `item type ${item.name}`;
    const how =
      "one field to a line, here or in a file imported by its path; the CMS import guide lists its fields";
    if (!item.fields.length)
      cmsProblem(
        item.unreadable === "schema"
          ? `${path}  ${subject} comes from a schema and can't be read — write its fields out as a named type, ${how}`
          : item.unreadable === "form"
            ? `${path}  ${subject} sits in a wrapper the reader can't follow and could not be read — write it as ${list ? "`Name[]` over a named type" : "a named type"}, ${how}`
            : `${path}  ${prop ? `the item type of "${prop}" is written inline and` : `item type ${item.name}`} could not be read — export it as a named type written over several lines, ${how}`,
      );
    for (const { name, doc } of item.fields)
      if (doc === null)
        cmsProblem(`${path}  field "${name}" of ${item.name} ${noDoc}`);
  }
}

if (notes.length)
  console.log(`Contrast kept below AA on purpose:\n  ${notes.join("\n  ")}`);
if (kept.length)
  console.log(`Kept from the source on purpose:\n  ${kept.join("\n  ")}`);
if (warnings.length)
  console.log(
    `CMS-ready warnings (${warnings.length}):\n  ${warnings.join("\n  ")}`,
  );
if (problems.length) {
  console.error(
    `Convention problems (${problems.length}):\n  ${problems.join("\n  ")}`,
  );
  process.exit(1);
}
console.log("Conventions OK.");
