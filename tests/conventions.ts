#!/usr/bin/env node
/**
 * `npm run check`'s "our own code" rule (scripts/conventions.ts, rule 5):
 * a component that imports a library, loads a script from another site or
 * keeps a Finsweet attribute fails it; the framework's own imports and a
 * package the owner allowed in `trix.allow` pass. Rule 6: a table built from
 * `div`s with ARIA roles fails, a real `<table>` passes. Rules 1 and 3: a px
 * length or media query marked `kept from the source` passes. Rule 7: a font
 * folder without its licence file or its section in THIRD-PARTY-NOTICES.md
 * fails, and so does a notice pointing at a file that is gone. Rule 8: a
 * `set:html` fed by a prop, by name, renamed, reached through `Astro.props` or
 * built into a `const`, fails while `CMS_READY` is on and only warns while it
 * is off or unset; HTML from a slot does not. Rule 9: a text node, or a string
 * the markup prints, of three or more words is hardcoded copy, failing while
 * `CMS_READY` is on and warning otherwise, unless it sits in `aria-hidden` or
 * `role="img"`, is a `{prop}`, a comment or entities, or lives in the demo's
 * components. Rule 10: the same block of three or more declarations in three
 * components, or a class role such as `_badge` in three content components,
 * warns as repeated CSS. Rule 11: a content prop or item field with no doc
 * comment, the picked props read from the component they come from, fails
 * while `CMS_READY` is on and only warns while it is off. Runs on a copy of
 * src/.
 *
 * Usage
 *   npm run test:conventions
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "trix-conventions-"));
cpSync("src", join(root, "src"), { recursive: true });
mkdirSync(join(root, "scripts"));
for (const file of ["conventions", "props"])
  cpSync(`scripts/${file}.ts`, join(root, `scripts/${file}.ts`));
for (const file of [
  "astro.config.mjs",
  "package.json",
  "LICENSE",
  "THIRD-PARTY-NOTICES.md",
])
  cpSync(file, join(root, file));

// Each run of the checker is a case.
let cases = 0;
const check = () => {
  cases++;
  const run = spawnSync("node", [join(root, "scripts/conventions.ts")], {
    encoding: "utf8",
  });
  return { ok: run.status === 0, out: run.stdout + run.stderr };
};

assert.ok(check().ok, "the framework passes as it is");
assert.doesNotMatch(
  check().out,
  /CMS-ready warnings/,
  "and prints no CMS-ready warning",
);

// A Windows checkout: `path.relative` answers with backslashes. The rules that
// read a file by its `src/components/…` path must still find it, and the lines
// print with forward slashes.
{
  const shim = `import path from "node:path";
import { syncBuiltinESMExports } from "node:module";
const relative = path.relative;
path.relative = (...a) => relative(...a).replaceAll("/", "\\\\");
syncBuiltinESMExports();`;
  const dir = join(root, "src/components/content");
  try {
    writeFileSync(
      join(dir, "CopyProbe.astro"),
      "---\n---\n<h2>Built for teams that ship</h2>\n",
    );
    writeFileSync(
      join(dir, "HtmlProbe.astro"),
      "---\nconst { heading } = Astro.props;\n---\n<p set:html={heading} />\n",
    );
    cases++;
    const run = spawnSync(
      "node",
      [
        "--import",
        `data:text/javascript,${encodeURIComponent(shim)}`,
        join(root, "scripts/conventions.ts"),
      ],
      { encoding: "utf8" },
    );
    const printed = run.stdout + run.stderr;
    assert.equal(
      run.status,
      1,
      `a Windows checkout runs the CMS-ready rules\n${printed}`,
    );
    for (const name of ["CopyProbe", "HtmlProbe"])
      assert.match(
        printed,
        new RegExp(`src/components/content/${name}\\.astro:\\d+ `),
        `${name} is named with forward slashes`,
      );
  } finally {
    rmSync(join(dir, "CopyProbe.astro"), { force: true });
    rmSync(join(dir, "HtmlProbe.astro"), { force: true });
  }
}

// Rule 8: `set:html` takes slot HTML, never a prop. A prop renamed in the
// destructure, typed or not, read off `Astro.props`, built into a `const`, or
// reached through an array callback (`items.map((item) => …)`, a typed
// `([k, v]: [string, string])` too, its type is not a name) still counts;
// `slotContent(…)` output and `<RichText set:html>` do not.
let ok: boolean, out: string;
const probePath = join(root, "src/components/content/HtmlProbe.astro");
const probe = `---
const { heading, text: body, items, groups } = Astro.props;
const icons = ["a", "b"];
const string = "<b>bold</b>";
const { lead }: Props = Astro.props;
const shown = heading.trim();
const html = render ? await slotContent(Astro.slots) : "";
const wrapped = html.trim();
const either = lead || (await slotContent(Astro.slots));
const gated = lead ? await slotContent(Astro.slots) : "";
---
<p data-case="a" set:html={heading} />
<p data-case="b" set:html={body} />
<p data-case="c" set:html={Astro.props.note} />
<p data-case="d" set:html={shown} />
<p data-case="e" set:html={html} />
<RichText data-case="f" set:html={body} />
<RichText><Fragment data-case="g" set:html={body} /></RichText>
<p data-case="h" set:html={wrapped} />
<p data-case="i" set:html={\`<b>\${heading}</b>\`} />
{items.map((item) => <p data-case="j" set:html={item.answer} />)}
{items.filter(Boolean).map(({ answer }) => <p data-case="k" set:html={answer} />)}
<p data-case="l" set:html={lead} />
<p data-case="m" set:html={either} />
<p data-case="n" set:html={gated} />
{Object.entries(groups).map(([key, value]) => <p data-case="o" set:html={value} />)}
{items.reduce((acc, entry) => [...acc, <p data-case="p" set:html={entry.body} />], [])}
{items.map((row) => {
  const rowHtml = row.html;
  return <p data-case="q" set:html={rowHtml} />;
})}
{items.map((card: Card) => <p data-case="r" set:html={card.html} />)}
{items.map((x, i) => <i data-case="s" set:html={icons[i]} />)}
{Object.entries(groups).map(([k, v]: [string, string]) => <p data-case="t" set:html={k} />)}
<p data-case="u" set:html={string} />
`;
const flagged = [
  "a",
  "b",
  "c",
  "d",
  "i",
  "j",
  "k",
  "l",
  "m",
  "o",
  "p",
  "q",
  "r",
  "t",
];
const slotHtml = ["e", "f", "g", "h", "n", "s", "u"];
const caseLine = (id: string) =>
  probe.split("\n").findIndex((l) => l.includes(`data-case="${id}"`)) + 1;
const named = (out: string, id: string) =>
  new RegExp(
    `HtmlProbe\\.astro:${caseLine(id)} {2}set:html takes the prop`,
  ).test(out);
const consts = join(root, "src/consts.ts");
const constsText = readFileSync(consts, "utf8");
const ready = "export const CMS_READY: boolean = true;";
assert.ok(constsText.includes(ready), "the template sets CMS_READY");
writeFileSync(probePath, probe);

({ ok, out } = check());
assert.ok(!ok, "a set:html fed by a prop fails while CMS_READY is on");
for (const id of flagged)
  assert.ok(named(out, id), `case ${id} is named\n${out}`);
for (const id of slotHtml)
  assert.ok(!named(out, id), `case ${id} (slot HTML, RichText) is not named`);
assert.doesNotMatch(
  out,
  /CMS-ready warnings/,
  "an error is not also a warning",
);

for (const setting of ["export const CMS_READY = false;", ""]) {
  writeFileSync(consts, constsText.replace(ready, setting));
  ({ ok, out } = check());
  assert.ok(ok, `CMS_READY off (${setting || "unset"}): exits 0\n${out}`);
  assert.match(out, /CMS-ready warnings \(\d+\):/);
  for (const id of flagged)
    assert.ok(
      named(out, id),
      `case ${id} is a warning (${setting || "unset"})`,
    );
  for (const id of slotHtml) assert.ok(!named(out, id));
}
writeFileSync(consts, constsText);
rmSync(probePath);
assert.ok(check().ok, "the probe is gone and the framework passes again");

// Rule 9: a text node of 3 or more words outside `aria-hidden` and
// `role="img"` is hardcoded copy: an error while CMS_READY is on, a warning
// while it is off or unset. A `{prop}`, a comment, an
// entity, two words, and the demo's own components do not count; a node split
// over lines counts as one.
const copy = `---
const { text, label, year, name } = Astro.props;
const note = "a frontmatter string of many words";
---
<h2>Built for teams that ship</h2>
<p>{text}</p>
<p>Two words</p>
<div aria-hidden="true"><span>Sample chart label text</span><img src="/x.png" alt="" /><br /></div>
<div role="img" aria-label={label}><p>Inside a mock up here</p><svg><g><circle /></g></svg></div>
{/* a comment of many words */}
<!-- another comment of many words -->
<p>&copy; {year}&nbsp;{name}</p>
<p>
  Split across
  two lines
</p>
<script>
  const words = "a script with many words";
</script>
`;
const copyAt = (id: string) =>
  copy.split("\n").findIndex((l) => l.includes(id)) + 1;
const copyDir = join(root, "src/components/content");
for (const name of ["CopyProbe", "StyleGuideProbe"])
  writeFileSync(join(copyDir, `${name}.astro`), copy);
const copyNamed = [
  `src/components/content/CopyProbe.astro:${copyAt("Built for")}  hardcoded copy "Built for teams that ship" — make it a prop whose default is this text (TRIX.md → CMS-ready, rule 1)`,
  `src/components/content/CopyProbe.astro:${copyAt("Split across")}  hardcoded copy "Split across two lines" — make it a prop whose default is this text (TRIX.md → CMS-ready, rule 1)`,
];
const copyLines = () =>
  out
    .split("\n")
    .filter((l) => l.includes("CopyProbe.astro"))
    .map((l) => l.trim());
({ ok, out } = check());
assert.ok(!ok, "hardcoded copy fails while CMS_READY is on");
assert.deepEqual(
  copyLines(),
  copyNamed,
  "the heading and the split paragraph, and nothing else",
);
assert.ok(
  !out.includes("StyleGuideProbe"),
  "the demo's components are not checked",
);
assert.doesNotMatch(
  out,
  /CMS-ready warnings/,
  "an error is not also a warning",
);
for (const setting of ["export const CMS_READY = false;", ""]) {
  writeFileSync(consts, constsText.replace(ready, setting));
  ({ ok, out } = check());
  assert.ok(ok, `CMS_READY off (${setting || "unset"}): exits 0\n${out}`);
  assert.match(out, /CMS-ready warnings \(\d+\):/);
  assert.deepEqual(copyLines(), copyNamed, `a warning (${setting || "unset"})`);
  assert.ok(!out.includes("StyleGuideProbe"));
}
writeFileSync(consts, constsText);
for (const name of ["CopyProbe", "StyleGuideProbe"])
  rmSync(join(copyDir, `${name}.astro`));
assert.ok(
  check().ok,
  "the copy probes are gone and the framework passes again",
);

// Writes the probes and expects `lines` from the files `which` matches: errors
// while CMS_READY is on, then the same lines under `CMS-ready warnings`, exit
// 0, while it is off or unset.
const copyCase = (
  files: Record<string, string>,
  which: RegExp,
  lines: string[],
  what: string,
) => {
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(copyDir, `${name}.astro`), text);
  const named = (from: string) =>
    from
      .split("\n")
      .filter((l) => which.test(l))
      .map((l) => l.trim().replace(/ — .*/, ""));
  ({ ok, out } = check());
  assert.ok(!ok, `${what}: fails while CMS_READY is on\n${out}`);
  assert.deepEqual(named(out), lines, what);
  for (const setting of ["export const CMS_READY = false;", ""]) {
    writeFileSync(consts, constsText.replace(ready, setting));
    ({ ok, out } = check());
    const off = `CMS_READY ${setting ? "false" : "unset"}`;
    assert.ok(ok, `${what}: ${off} exits 0\n${out}`);
    assert.match(out, /CMS-ready warnings \(\d+\):/);
    assert.deepEqual(
      named(out.slice(out.indexOf("CMS-ready warnings"))),
      lines,
      `${what} (${off})`,
    );
  }
  writeFileSync(consts, constsText);
  for (const name of Object.keys(files)) rmSync(join(copyDir, `${name}.astro`));
};

// Rule 9 reads markup inside `{…}` too: Trix's `{render && (…)}` wraps all of
// the chrome, and `.map(…)` callbacks hold the repeated items. The copy in
// them is named; the `) : (` between branches and a `{prop}` are not words;
// `aria-hidden={true}` hides, and so does it on a component such as `<Link>`.
const chrome = `---
const { items, render, name } = Astro.props;
---
{render && (
  <footer>
    <address>12 Main Street, Springfield</address>
    <p>Made with care in Berlin</p>
    <p>{name}</p>
  </footer>
)}
<ul>
  {items.map((item) => <li>Another line of copy {item}</li>)}
</ul>
{render ? (
  <p>{name}</p>
) : (
  <p>{items}</p>
)}
<span aria-hidden={true}>three hidden words here</span>
<Link aria-hidden="true">three more hidden words</Link>
<Col>three words in Col</Col>
`;
const chromeAt = (id: string) =>
  chrome.split("\n").findIndex((l) => l.includes(id)) + 1;
copyCase(
  { ChromeProbe: chrome },
  /ChromeProbe\.astro/,
  [
    `src/components/content/ChromeProbe.astro:${chromeAt("12 Main")}  hardcoded copy "12 Main Street, Springfield"`,
    `src/components/content/ChromeProbe.astro:${chromeAt("Made with")}  hardcoded copy "Made with care in Berlin"`,
    `src/components/content/ChromeProbe.astro:${chromeAt("Another line")}  hardcoded copy "Another line of copy"`,
    `src/components/content/ChromeProbe.astro:${chromeAt("<Col>")}  hardcoded copy "three words in Col"`,
  ],
  "copy in {render && (…)} and in .map(…) is named; hidden and punctuation are not",
);

// Rule 9 reads the strings an expression prints, each on its own, and counts a
// number as a word: a lone number, a two-word label (an apostrophe in it
// included) and a string compared with `===` on either side are not copy; a
// longer one is named with its apostrophe as written. The
// text around a string is one node. Code between two tags of one expression,
// after its last tag or in a `//` comment is not copy; nor is a tag with `/*`,
// `{a > b}` or a tag of its own in an attribute, and copy after it is still
// read. Copy directly inside a fragment `<>…</>` is read.
const strings = `---
const { render, featured, label, open, kind, href, onClick, isButton, show, x, a, b, price, items, cond, primary, secondary, tertiary } = Astro.props;
---
{render && (
  <div>
    {featured ? "Our most popular plan" : ""}
    {label ?? "Read the full guide"}
    <button>{open ? "Close menu" : "Open menu"}</button>
    <p>{label ?? "Let's talk"}</p>
    <button>{open ? "Don't show" : "Show"}</button>
    <p>{open ? "Don't show it" : ""}</p>
    {kind === "a very long enum value" && <b>{kind}</b>}
    {"a very long enum value" === kind && <b>{kind}</b>}
    <p><strong>98%</strong> <span>2024</span></p>
    <p>10,000+ users served</p>
    <p>Two words {x ? "a b" : ""} two more</p>
    <p>Starting at {price ?? "$29"} per month</p>
    {href ? <a href={href}>{label}</a> : onClick !== undefined && isButton ? <button>{label}</button> : null}
    {cond ? <b>x</b> : primary ?? secondary ?? tertiary.map((i) => i)}
    {items.map((item) => (
      // each card's link covers the card's whole area
      <li>{item}</li>
    ))}
    {label ?? "https://example.com"} <b>Some copy here now</b>
    <a data-x={a > b} href="/files/*">x</a>
    <form>
      <input type="file" accept="image/*" />
      <p>Upload your best photo here</p>
      {/* the button below */}
    </form>
    {show && <>Three words of fragment copy</>}
    {x && <>Some intro words <b>bold</b> middle words here <i>y</i></>}
    <Card icon={<Icon name="x" />}>body</Card>
    {x == null ? "Nothing here yet" : x}
    {a && <p>one</p>}more words after here
  </div>
)}
`;
const stringsAt = (id: string) =>
  strings.split("\n").findIndex((l) => l.includes(id)) + 1;
copyCase(
  { StringsProbe: strings },
  /StringsProbe\.astro/,
  [
    ["Our most", "Our most popular plan"],
    ["Read the", "Read the full guide"],
    ["Don't show it", "Don't show it"],
    ["10,000+", "10,000+ users served"],
    ["Two words {", "Two words two more"],
    ["Starting at", "Starting at per month"],
    ["Some copy", "Some copy here now"],
    ["Upload your", "Upload your best photo here"],
    ["Three words", "Three words of fragment copy"],
    ["Some intro", "Some intro words"],
    ["Some intro", "middle words here"],
    ["Nothing here", "Nothing here yet"],
    ["more words after", "more words after here"],
  ].map(
    ([id, words]) =>
      `src/components/content/StringsProbe.astro:${stringsAt(id)}  hardcoded copy "${words}"`,
  ),
  "strings, numbers, fragments and the text around a string are read; labels, enums, lone numbers, code, comments and tags are not",
);

// Rule 9 reads a file whatever its line endings or leading BOM (a Windows
// checkout is CRLF), and markup commented out inside `{/* … */}` is not copy.
const plain = `---
const { prop } = Astro.props;
const note = "a frontmatter string of many words";
---
<p>{prop}</p>
`;
const crlf = (s: string) => s.replace(/\n/g, "\r\n");
const crlfHeading = `---
const { prop } = Astro.props;
const note = "a frontmatter string of many words";
---
<p>{prop}</p>
<h2>Built for teams that ship</h2>
`;
const commented = `---
const { prop } = Astro.props;
---
<p>{prop}</p>
{/* <p class="old">Limited offer ends soon</p> */}
<p>{prop}</p>
`;
copyCase(
  {
    CrlfProbe: crlf(plain),
    BomProbe: "\uFEFF" + plain,
    CrlfHeadingProbe: crlf(crlfHeading),
    CommentedProbe: commented,
  },
  /(Crlf|Bom|CrlfHeading|Commented)Probe\.astro/,
  [
    `src/components/content/CrlfHeadingProbe.astro:${crlfHeading.split("\n").findIndex((l) => l.includes("Built for")) + 1}  hardcoded copy "Built for teams that ship"`,
  ],
  "CRLF and BOM frontmatter is not copy, a CRLF heading is named on its line, commented-out markup is not copy",
);

// A self-closing `<style … />` or `<script … />` has no body and no closing
// tag: the CSS reads (rule 3) and the copy reads (rule 9) go on past it, and a
// px length in the markup after it is not CSS.
const selfClosing = {
  SelfCloseStyleProbe: `---
const css = ":root{}";
---
<style is:inline set:html={css} />
<section class="self-close-style_wrap">
  <p>A 16px grid</p>
</section>
<style>
  .self-close-style_wrap { color: blue; }
</style>
`,
  SelfCloseScriptProbe: `---
const json = "{}";
---
<script is:inline type="application/ld+json" set:html={json} />
<section class="self-close-script_wrap">
  <p>Three words here</p>
</section>
<script>
  console.log(1);
</script>
`,
  // A `>` in the attributes of a self-closing tag does not end it.
  SelfCloseGtProbe: `---
const a = 1;
const b = 2;
---
<style set:html={a > b} />
<script set:html={a > b} />
<section class="self-close-gt_wrap">
  <p>Hidden 16px words</p>
</section>
<style>
  .self-close-gt_wrap { color: blue; }
</style>
<script>
  console.log(1);
</script>
`,
};
copyCase(
  selfClosing,
  /SelfClose\w+Probe/,
  [
    `src/components/content/SelfCloseGtProbe.astro:8  hardcoded copy "Hidden 16px words"`,
    `src/components/content/SelfCloseScriptProbe.astro:6  hardcoded copy "Three words here"`,
    `src/components/content/SelfCloseStyleProbe.astro:6  hardcoded copy "A 16px grid"`,
  ],
  "a self-closing style or script hides nothing: the copy after it is named, its px is not CSS",
);

// `define:vars={{ … }}` holds two levels of braces: the script and style it
// sits on are still code to rule 9, and a px length in that style still fails
// rule 3.
copyCase(
  {
    DefineVarsProbe: `---
const { id, accent } = Astro.props;
---
<div id={id} class="define-vars_wrap"></div>
<script define:vars={{ id }}>const el = document.getElementById(id); if (el) el.dataset.state = "ready";</script>
<style define:vars={{ accent }}>
  .define-vars_wrap { grid-template-areas: "a b c" "d e f"; }
</style>
<p>Copy after them here</p>
`,
  },
  /DefineVarsProbe/,
  [
    `src/components/content/DefineVarsProbe.astro:9  hardcoded copy "Copy after them here"`,
  ],
  "a define:vars script and style are code; the copy after them is named",
);
writeFileSync(
  join(copyDir, "DefineVarsPxProbe.astro"),
  '<i class="define-vars-px_wrap"></i>\n<style define:vars={{ accent }}>\n  .define-vars-px_wrap { width: 12px; }\n</style>\n',
);
({ ok, out } = check());
assert.ok(!ok, "a px length in a define:vars style fails");
assert.match(out, /DefineVarsPxProbe\.astro {2}12px — use rem/);
rmSync(join(copyDir, "DefineVarsPxProbe.astro"));

// An ordinary `<style>` with a px length still fails rule 3.
writeFileSync(
  join(copyDir, "PxProbe.astro"),
  '<i class="px_wrap"></i>\n<style>\n  .px_wrap { width: 16px; }\n</style>\n',
);
({ ok, out } = check());
assert.ok(!ok, "a px length in a style block fails");
assert.match(out, /PxProbe\.astro {2}16px — use rem/);
rmSync(join(copyDir, "PxProbe.astro"));

// Rule 10: the same block of 3 or more declarations in three components is
// one warning, whatever the order, spacing or nested blocks; so is a class
// role (`_badge`) in three content components. Warnings only.
const badge = (family: string, decls: string[], hover: string) =>
  `<span class="${family}_badge"></span>
<style is:global>
  @layer components {
    .${family}_badge {
      ${decls.join("\n      ")}
      &:hover { opacity: ${hover}; }
      @media (width >= 48rem) { padding: 2rem; }
    }
  }
</style>
`;
const four = [
  "display: inline-flex;",
  "padding: 0.25rem 0.75rem;",
  "border-radius: 99rem;",
  "background-color: var(--background);",
];
const probes = {
  PriceProbe: badge("price", four, "0.8"),
  TeamProbe: badge("team", [...four].reverse(), "0.8"),
  FaqProbe: badge(
    "faq",
    [
      "Border-Radius :  99rem;",
      "background-color:var(--background);",
      "display:  inline-flex;",
      "padding: 0.25rem   0.75rem;",
    ],
    "0.5",
  ),
};
for (const [name, text] of Object.entries(probes))
  writeFileSync(join(copyDir, `${name}.astro`), text);
({ ok, out } = check());
assert.ok(ok, `repeated CSS only warns\n${out}`);
const files3 = Object.keys(probes)
  .sort()
  .map((n) => `src/components/content/${n}.astro`);
const same = out.split("\n").filter((l) => l.includes("same declarations"));
assert.deepEqual(
  same.map((l) => l.trim()),
  [
    `same declarations in ${files3.join(", ")} — make it one component or a variant (TRIX.md → Variants over new components)`,
  ],
  "one warning for the block, nested blocks, order and spacing aside",
);
const role = out.split("\n").filter((l) => l.includes("_badge in"));
assert.deepEqual(
  role.map((l) => l.trim()),
  [
    `_badge in ${files3.join(", ")} — compare their rules; a shared part becomes a library component or a variant, a look-alike stays`,
  ],
  "one warning for the role",
);

// One file with three of the four declarations no longer shares the block, but
// still uses the role.
writeFileSync(
  join(copyDir, "FaqProbe.astro"),
  badge("faq", four.slice(0, 3), "0.8"),
);
({ ok, out } = check());
assert.ok(ok, "still only a warning");
assert.ok(!out.includes("same declarations"), "three of four is another block");
assert.match(out, /_badge in .*FaqProbe\.astro.* — compare their rules/);

for (const name of Object.keys(probes)) rmSync(join(copyDir, `${name}.astro`));
({ ok, out } = check());
assert.ok(ok, "the CSS probes are gone and the framework passes again");
assert.ok(
  !out.includes("same declarations") && !out.includes("compare their rules"),
  "the template repeats no CSS",
);

// Rule 10b reads BEM too: `hero__badge`, `cta__badge` and `price_badge` are
// one role, `_badge`; `_wrap` and `__wrap` are left out.
const bemRole = (cls: string) => `<span class="${cls}"></span>
<style is:global>
  @layer components {
    .${cls} { color: red; }
  }
</style>
`;
const bem = {
  HeroProbe: bemRole("hero__badge"),
  CtaProbe: bemRole("cta__badge"),
  PriceProbe: bemRole("price_badge"),
};
const wraps = {
  WrapOneProbe: bemRole("one__wrap"),
  WrapTwoProbe: bemRole("two__wrap"),
  WrapThreeProbe: bemRole("three_wrap"),
};
for (const [name, text] of Object.entries({ ...bem, ...wraps }))
  writeFileSync(join(copyDir, `${name}.astro`), text);
({ ok, out } = check());
assert.ok(ok, "a BEM role only warns");
const bemFiles = Object.keys(bem)
  .sort()
  .map((n) => `src/components/content/${n}.astro`);
assert.deepEqual(
  out
    .split("\n")
    .filter((l) => /_(badge|wrap) in/.test(l))
    .map((l) => l.trim()),
  [
    `_badge in ${bemFiles.join(", ")} — compare their rules; a shared part becomes a library component or a variant, a look-alike stays`,
  ],
  "one warning for the role, `hero__badge` and `price_badge` alike; no `_wrap`",
);
for (const name of Object.keys({ ...bem, ...wraps }))
  rmSync(join(copyDir, `${name}.astro`));
assert.ok(check().ok, "the BEM probes are gone and the framework passes again");

// A modifier is not part of its role: `y_badge--on` is the role `_badge`, so
// the fourth component joins the three and no `_badge--on` is named.
const modifier = {
  OneProbe: bemRole("one_badge"),
  TwoProbe: bemRole("two_badge"),
  ThreeProbe: bemRole("three_badge"),
  OnProbe: bemRole("y_badge--on"),
};
for (const [name, text] of Object.entries(modifier))
  writeFileSync(join(copyDir, `${name}.astro`), text);
({ ok, out } = check());
assert.ok(ok, "a modifier role only warns");
assert.deepEqual(
  out
    .split("\n")
    .filter((l) => /_badge\S* in/.test(l))
    .map((l) => l.trim()),
  [
    `_badge in ${Object.keys(modifier)
      .sort()
      .map((n) => `src/components/content/${n}.astro`)
      .join(
        ", ",
      )} — compare their rules; a shared part becomes a library component or a variant, a look-alike stays`,
  ],
  "one warning for `_badge`, all four listed, no `_badge--on`",
);
for (const name of Object.keys(modifier))
  rmSync(join(copyDir, `${name}.astro`));
assert.ok(
  check().ok,
  "the modifier probes are gone and the framework passes again",
);

// Rule 10a leaves out the demo's components (the template already repeats a
// block between StyleGuideComponents and Filter, and an `@property` body
// between StyleGuideIndex and Tabs, which a site cannot fold), `@property`
// bodies, and the steps inside `@keyframes`.
const lone = `<div class="lone_row"></div>
<style is:global>
  @layer components {
    .lone_row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }
  }
  @property --lone-start {
    syntax: "<length>";
    inherits: false;
    initial-value: 0px;
  }
</style>
`;
const steps = (n: string) => `<i class="${n}_i"></i>
<style is:global>
  @keyframes ${n}-in {
    from { opacity: 0; translate: 0 1rem; scale: 0.9; }
    to { opacity: 1; translate: 0; scale: 1; }
  }
</style>
`;
const alone = ["LoneProbe", "StepOneProbe", "StepTwoProbe", "StepThreeProbe"];
writeFileSync(join(copyDir, "LoneProbe.astro"), lone);
for (const n of ["One", "Two", "Three"])
  writeFileSync(join(copyDir, `Step${n}Probe.astro`), steps(n.toLowerCase()));
({ ok, out } = check());
assert.ok(ok, "still only a warning");
assert.ok(
  !out.includes("same declarations"),
  `demo components, @property and @keyframes are not repeated CSS\n${out}`,
);
for (const n of alone) rmSync(join(copyDir, `${n}.astro`));
assert.ok(check().ok, "the probes are gone and the framework passes again");

// Rule 11: every prop of a content, section or global component has a one
// line doc comment, a `Pick` read from the component it picks from. An error
// while `CMS_READY` is on, a warning while it is off.
const docPath = join(copyDir, "DocProbe.astro");
writeFileSync(
  docPath,
  `---
import type { ComponentProps } from "astro/types";
import Section from "@/components/wrapper/Section.astro";
interface Props extends Pick<ComponentProps<typeof Section>, "render"> {
  /** Shown above. */
  eyebrow?: string;
  heading?: string;
  class?: string;
}
const { eyebrow, heading } = Astro.props;
---
<p>{eyebrow}{heading}</p>
`,
);
({ ok, out } = check());
assert.ok(!ok, "a prop with no doc comment fails while CMS_READY is on");
assert.match(
  out,
  /DocProbe\.astro {2}prop "heading" has no doc comment — one line on what it holds; the CMS import guide reads it/,
);
assert.doesNotMatch(
  out,
  /prop "(eyebrow|render|class)"/,
  "documented props pass, and `class` explains itself",
);
// A `Pick` is followed to the component it picks from: the picked prop of a
// source with no doc comment is named, under the picking component. Were the
// `Pick` not resolved, the picker would have no props and this would fail.
const srcPath = join(copyDir, "PickSourceProbe.astro");
const pickPath = join(copyDir, "PickerProbe.astro");
writeFileSync(
  srcPath,
  `---
interface Props {
  /** Documented. */
  title?: string;
  undocumented?: string;
}
const { title, undocumented } = Astro.props;
---
<p>{title}{undocumented}</p>
`,
);
writeFileSync(
  pickPath,
  `---
import type { ComponentProps } from "astro/types";
import PickSource from "@/components/content/PickSourceProbe.astro";
interface Props extends Pick<ComponentProps<typeof PickSource>, "title" | "undocumented"> {}
const { title, undocumented } = Astro.props;
---
<p>{title}{undocumented}</p>
`,
);
({ ok, out } = check());
assert.match(
  out,
  /PickerProbe\.astro {2}prop "undocumented" has no doc comment/,
  "a picked prop with no doc comment is named under the picker",
);
assert.doesNotMatch(
  out,
  /PickerProbe\.astro {2}prop "title"/,
  "a picked prop with a doc comment passes",
);
rmSync(srcPath);
rmSync(pickPath);
// A component saved with a BOM and CRLF line endings is read all the same.
const bomDocPath = join(copyDir, "BomDocProbe.astro");
writeFileSync(
  bomDocPath,
  "\uFEFF" +
    "---\ninterface Props {\n  first?: string;\n  second?: string;\n}\nconst { first, second } = Astro.props;\n---\n<p>{first}{second}</p>\n".replaceAll(
      "\n",
      "\r\n",
    ),
);
({ ok, out } = check());
for (const name of ["first", "second"])
  assert.match(
    out,
    new RegExp(`BomDocProbe\\.astro {2}prop "${name}" has no doc comment`),
    `a BOM and CRLF component's undocumented prop "${name}" is named`,
  );
rmSync(bomDocPath);
// An item type's fields are checked as fields of that type, not as props.
const itemPath = join(copyDir, "ItemProbe.astro");
writeFileSync(
  itemPath,
  `---
export type Card = {
  /** The card's title. */
  title: string;
  link: string;
};
interface Props {
  /** The cards, in order. */
  cards?: Card[];
}
const { cards = [] } = Astro.props;
---
<ul>{cards.map((c) => <li>{c.title}</li>)}</ul>
`,
);
({ ok, out } = check());
assert.match(
  out,
  /ItemProbe\.astro {2}field "link" of Card has no doc comment — one line on what it holds; the CMS import guide reads it/,
  "an item field with no doc comment is named with its type",
);
assert.doesNotMatch(
  out,
  /ItemProbe\.astro {2}(prop "(title|link)"|field "title")/,
  "a documented field passes, and no field is read as a prop",
);
rmSync(itemPath);
// An item type the reader can't read, written on one line or imported from a
// path that leads nowhere, is named rather than passed. A literal alias,
// local or imported, is no item type.
const unreadPaths = [
  join(copyDir, "OneLineProbe.astro"),
  join(copyDir, "LostProbe.astro"),
  join(copyDir, "InlineProbe.astro"),
  join(copyDir, "SchemaProbe.astro"),
  join(copyDir, "WrapperProbe.astro"),
];
const listProbe = (imports: string) => `---
${imports}
interface Props {
  /** The cards, in order. */
  cards?: Card[];
  /** The sizes. */
  sizes?: Size[];
}
const { cards = [], sizes = [] } = Astro.props;
---
<ul>{cards.length}{sizes.length}</ul>
`;
writeFileSync(
  unreadPaths[0],
  listProbe(
    'export type Card = { title: string; link: string };\ntype Size = "a" | "b";',
  ),
);
writeFileSync(
  unreadPaths[1],
  listProbe(
    'import type { Card } from "@/types/gone";\nimport type { SpaceStep as Size } from "@/styles/generated/tokens.ts";',
  ),
);
// Typed inline, every line documented, the items still have no type to export.
writeFileSync(
  unreadPaths[2],
  `---
interface Props {
  /** The cards, in order. */
  cards?: {
    /** The card's title. */
    title: string;
  }[];
}
const { cards = [] } = Astro.props;
---
<ul>{cards.length}</ul>
`,
);
// A type a schema gives has its own words: it is not written inline.
writeFileSync(
  unreadPaths[3],
  `---
import type { CollectionEntry } from "astro:content";
interface Props {
  /** The posts, in order. */
  posts?: Record<string, CollectionEntry<"blog">>;
}
const { posts = {} } = Astro.props;
---
<ul>{Object.keys(posts).length}</ul>
`,
);
// A wrapper it can't follow is named, with `Name[]` only for a list; a generic
// object type and `NonNullable` around one are read.
writeFileSync(
  unreadPaths[4],
  `---
export type Card = {
  /** The card's title. */
  title: string;
};
export type Responsive<T> = {
  /** On small screens. */
  sm?: T;
  /** On large screens. */
  lg?: T;
};
type Cols = 1 | 2;
interface Props {
  /** One card. */
  one?: Pick<Card, "title">;
  /** The cards. */
  many?: Pick<Card, "title">[];
  /** The columns. */
  columns?: Responsive<Cols>;
  /** The call to action. */
  cta?: NonNullable<Card>;
}
const { one, many = [], columns, cta } = Astro.props;
---
<ul>{many.length}{one}{columns}{cta}</ul>
`,
);
({ ok, out } = check());
assert.match(
  out,
  /WrapperProbe\.astro {2}the item type of "one" sits in a wrapper the reader can't follow and could not be read — write it as a named type, one field to a line/,
  `a wrapper around one is named without Name[]\n${out}`,
);
assert.match(
  out,
  /WrapperProbe\.astro {2}the item type of "many" sits in a wrapper the reader can't follow and could not be read — write it as `Name\[\]` over a named type, one field to a line/,
  `a wrapper in a list is named with Name[]\n${out}`,
);
assert.doesNotMatch(
  out,
  /WrapperProbe\.astro {2}.*"(columns|cta)"/,
  `a generic object type and NonNullable are read\n${out}`,
);
for (const probe of ["OneLineProbe", "LostProbe"])
  assert.match(
    out,
    new RegExp(`${probe}\\.astro {2}item type Card could not be read`),
    `${probe}: an item type it can't read is named\n${out}`,
  );
assert.match(
  out,
  /InlineProbe\.astro {2}the item type of "cards" is written inline and could not be read — export it as a named type/,
  `an inline item type is named\n${out}`,
);
assert.match(
  out,
  /SchemaProbe\.astro {2}the item type of "posts" comes from a schema and can't be read — write its fields out as a named type, one field to a line/,
  `a schema type is named in its own words\n${out}`,
);
assert.doesNotMatch(out, /SchemaProbe\.astro.*written inline/);
assert.doesNotMatch(out, /InlineProbe\.astro {2}prop "title"/);
assert.doesNotMatch(out, /item type Size/, "a literal alias is no item type");
for (const path of unreadPaths) rmSync(path);

writeFileSync(
  consts,
  constsText.replace(ready, "export const CMS_READY = false;"),
);
({ ok, out } = check());
assert.ok(ok, `CMS_READY off: exits 0\n${out}`);
assert.match(out, /CMS-ready warnings[\s\S]*prop "heading" has no doc comment/);
writeFileSync(consts, constsText);
rmSync(docPath);
assert.ok(check().ok, "the doc probe is gone and the framework passes again");

mkdirSync(join(root, "src/components/probe"));
writeFileSync(
  join(root, "src/components/probe/Probe.astro"),
  `---
import { mount } from "@/utils/mount.ts";
import type { HTMLAttributes } from "astro/types";
import Three from "three";
---
<div fs-list-element="list" data-note="fs-in-a-value-is-fine"></div>
<p class="card fs-lg wide">The fs-list attribute, named in prose, is fine.</p>
<script src="https://cdn.jsdelivr.net/npm/@finsweet/attributes@2/attributes.js"></script>
<script is:inline src="//unpkg.com/lenis"></script>
<script src="/local.js"></script>
<script>
  import gsap from "gsap";
  import Swiper from "swiper/bundle";
  import "@c15t/core/runtime";
  import { navigate } from "astro:transitions/client";
  const ends = [["from", "greater-equal"]];
  const letters = Array.from("abc");
</script>
<style>
  @import "./local.css";
</style>
`,
);

({ ok, out } = check());
assert.ok(!ok, "a library, a remote script or a Finsweet attribute fails");
for (const found of [
  "imports three",
  "imports gsap",
  "imports swiper",
  "loads https://cdn.jsdelivr.net",
  "loads //unpkg.com/lenis",
  "fs-list-element is a Finsweet attribute",
])
  assert.match(out, new RegExp(found.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
for (const fine of [
  "mount",
  "astro",
  "@c15t",
  "local.js",
  "local.css",
  "fs-in-a-value",
])
  assert.doesNotMatch(out, new RegExp(`(imports|loads) \\S*${fine}`));
assert.doesNotMatch(
  out,
  /fs-lg|fs-list is/,
  "a class or prose is not Finsweet",
);
assert.equal(out.match(/Probe\.astro/g)?.length, 6, "nothing else is reported");

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
pkg.trix.allow = {
  three: "3D hero on /product — approved",
  "unpkg.com": "test: a service the owner chose, allowed by host",
  "@finsweet/attributes": "test: the owner keeps Finsweet",
};
writeFileSync(join(root, "package.json"), JSON.stringify(pkg));
({ out } = check());
assert.doesNotMatch(out, /imports three/, "an allowed package passes");
assert.doesNotMatch(out, /loads \/\/unpkg\.com/, "an allowed host passes");
assert.doesNotMatch(out, /Finsweet attribute/, "allowed Finsweet passes");
assert.match(out, /imports gsap/, "and only those");
assert.match(out, /loads https:\/\/cdn\.jsdelivr\.net/, "and only those");

// Rule 6: a table built from divs and ARIA roles fails; a real table, even
// with roles of its own, and an interactive grid pass.
writeFileSync(
  join(root, "src/components/probe/Fake.astro"),
  `<div class="plans" role="table">
  <div role="row"><span role="columnheader">Plan</span></div>
  <div role="row"><span role="cell">Free</span></div>
</div>
<table aria-label="Plans"><tr role="row"><th scope="col" role="columnheader">Plan</th><td role="cell">Free</td></tr></table>
<div role="grid"><div role="gridcell">1</div></div>
`,
);
({ out } = check());
for (const role of ["table", "row", "columnheader", "cell"])
  assert.match(
    out,
    new RegExp(`Fake\\.astro:\\d+  role="${role}" fakes a table`),
  );
assert.equal(
  out.match(/Fake\.astro/g)?.length,
  5,
  "the divs and spans only, not the table or the grid",
);

// Rules 1 and 3: a value kept from the source on purpose passes, and is
// listed; the same value without the mark still fails.
writeFileSync(
  join(root, "src/components/probe/Kept.astro"),
  `<div class="kept_wrap"></div>
<style>
  .kept_wrap { padding: 3px; /* kept from the source — the owner's hairline grid */ }
  .kept_wrap { margin: 7px; }
  @media (width >= 90rem) { /* kept from the source — a fourth breakpoint */
    .kept_wrap { gap: 0; }
  }
  @media (width >= 85rem) {
    .kept_wrap { gap: 0; }
  }
</style>
`,
);
({ out } = check());
assert.match(
  out,
  /Kept from the source on purpose:[\s\S]*Kept\.astro:3 {2}3px/,
);
assert.match(out, /Kept\.astro:5 {2}media query at 90rem/);
assert.match(out, /Kept\.astro {2}7px — use rem/, "an unmarked px still fails");
assert.match(out, /Kept\.astro:8 {2}media query at 85rem — use a breakpoint/);
assert.doesNotMatch(
  out,
  /Kept\.astro {2}3px|90rem — use/,
  "kept is not failed",
);

// Rule 7: a font's licence and its notice travel with its files.
mkdirSync(join(root, "src/assets/fonts/onest"));
writeFileSync(join(root, "src/assets/fonts/onest/onest.woff2"), "");
({ out } = check());
assert.match(out, /fonts\/onest\/ {2}holds no licence file/);
assert.match(
  out,
  /fonts\/onest\/ {2}has no section in THIRD-PARTY-NOTICES\.md/,
);
writeFileSync(join(root, "src/assets/fonts/onest/OFL.txt"), "");
const notices = join(root, "THIRD-PARTY-NOTICES.md");
writeFileSync(
  notices,
  readFileSync(notices, "utf8") +
    "\n## Onest\n\nIn `src/assets/fonts/onest/`, [OFL](src/assets/fonts/onest/OFL.txt).\n",
);
({ out } = check());
assert.doesNotMatch(
  out,
  /fonts\/onest\//,
  "a font with its licence and notice passes",
);
rmSync(join(root, "src/assets/fonts/inter"), { recursive: true });
({ out } = check());
assert.match(
  out,
  /THIRD-PARTY-NOTICES\.md:\d+ {2}points at src\/assets\/fonts\/inter\/LICENSE, which doesn't exist/,
  "a notice for a font that left fails",
);

console.log(
  `The our-own-code, real-table, kept-from-the-source, notices and CMS-ready rules hold: ${cases} cases pass.`,
);
