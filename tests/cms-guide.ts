#!/usr/bin/env node
/**
 * Checks `npm run cms:guide` on a small fixture site: the pages table, the
 * known limits it computes, a section's props, the shared parts, a Notes
 * section that survives every run, and this repository's own pages.
 *
 * Usage: node tests/cms-guide.ts
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const repo = resolve(import.meta.dirname, "..");
const script = join(repo, "scripts/cms/guide.ts");
let passed = 0;
const it = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`ok  ${name}`);
};

const tmp = mkdtempSync(join(tmpdir(), "trix-cms-guide-"));
const site = join(tmp, "site");
const put = (path: string, text: string, root = site) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const prettier = (file: string) =>
  execFileSync(join(repo, "node_modules/.bin/prettier"), ["--check", file], {
    stdio: "pipe",
  });
const run = (root: string, out: string) =>
  execFileSync("node", [script, "--root", root, "--out", out], {
    encoding: "utf8",
  });

const page = (layout: string, body: string, imports = "") =>
  `---\nimport ${layout} from "@/layouts/BaseLayout.astro";\n${imports}---\n\n<${layout}>\n${body}\n</${layout}>\n`;
const hero = `import Hero from "@/components/content/Hero.astro";\n`;
const faq = `import Faq from "@/components/content/Faq.astro";\n`;

try {
  put("src/layouts/BaseLayout.astro", "---\n---\n<main><slot /></main>\n");
  put(
    "src/components/content/Hero.astro",
    `---
import Badge from "@/components/item/Badge.astro";

export type Item = {
  /** The item's label. */
  label: string;
};

interface Props {
  /** Set \`false\` to output nothing. */
  render?: boolean;
  /** Extra classes. */
  class?: string;
  /** The page's h1. */
  title?: string;
  /** The items, in order. */
  items?: Item[];
}

const { render = true, title = "Hi", items = [] } = Astro.props;
---

<section><Badge />{title}</section>
`,
  );
  put(
    "src/components/content/Faq.astro",
    `---\nimport Label from "@/components/typography/Label.astro";\ninterface Props {\n  /** The questions 🙂, *each* in its own words. */\n  questions?: string[];\n}\nconst { questions = [] } = Astro.props;\n---\n<section><Label />{questions}</section>\n`,
  );
  put(
    "src/components/section/Contact.astro",
    `---\n---\n<section>Contact</section>\n`,
  );
  put(
    "src/components/item/Badge.astro",
    `---\ninterface Props {\n  /** The colour. */\n  tone?: "green" | "quiet";\n  /** The element. */\n  tag?: "span" | "strong";\n  /** What it does in a form. */\n  type?: "button" | "submit";\n}\nconst { tone = "green" } = Astro.props;\n---\n<span>{tone}</span>\n`,
  );
  put(
    "src/components/typography/Label.astro",
    `---\ninterface Props {\n  /** The element. */\n  tag?: "p" | "span";\n}\n---\n<p><slot /></p>\n`,
  );
  put(
    "src/components/views/Shared.astro",
    `---\n${hero}${faq}---\n<Hero />\n<Faq />\n`,
  );
  put(
    "src/pages/index.astro",
    page("Layout", "  <Hero />\n  <Faq />", hero + faq),
  );
  put(
    "src/pages/about.astro",
    page(
      "Page",
      "  <Hero />\n  <div>loose</div>\n  <Contact />",
      hero + `import Contact from "@/components/section/Contact.astro";\n`,
    ),
  );
  put("src/pages/blog/[slug].astro", page("Layout", "  <Hero />", hero));
  put("src/pages/docs/[...slug].astro", page("Layout", "  <Faq />", faq));
  const shared = `import Shared from "@/components/views/Shared.astro";\n`;
  put("src/pages/a.astro", page("Layout", "  <Shared />", shared));
  put("src/pages/b.astro", page("Layout", "  <Shared />", shared));
  put("src/pages/notes.md", "# Notes\n");
  put("src/pages/feed.xml.ts", "export const GET = () => new Response('');\n");

  const out = "docs/cms-import.md";
  const text = () => readFileSync(join(site, out), "utf8");
  const between = (from: string, to: string) => {
    const start = text().indexOf(`\n${from}\n`);
    const end = text().indexOf(`\n${to}\n`, start + 1);
    assert.ok(start >= 0 && end > start, `${from} … ${to}`);
    return text().slice(start, end);
  };

  const printed = run(site, out);
  it("prints what it wrote", () => {
    assert.match(
      printed,
      /^Wrote docs\/cms-import\.md: 6 routes, 3 sections\.$/m,
    );
  });

  it("the pages table lists the routes in order with their sections", () => {
    const rows = [
      ...between("## Pages", "## Page SEO").matchAll(/^\| `([^`]+)`/gm),
    ];
    assert.deepEqual(
      rows.map((m) => m[1]),
      ["/", "/a", "/about", "/b", "/blog/[slug]", "/docs/[...slug]"],
    );
    const row = (route: string) =>
      between("## Pages", "## Page SEO")
        .split("\n")
        .find((l) => l.startsWith(`| \`${route}\``))!;
    assert.match(row("/"), /Hero · Faq/);
    assert.match(row("/about"), /Hero · Contact/);
    assert.ok(!row("/about").includes("div"));
    assert.match(
      row("/a"),
      /View → `src\/components\/views\/Shared\.astro`: Hero · Faq/,
    );
  });

  it("the known limits are computed", () => {
    const limits = between("## Known limits", "## Notes");
    const bullet = (needle: string) =>
      limits.split("\n").find((l) => l.includes(needle))!;
    assert.match(bullet("/about"), /`<div>`.*rule 5/);
    for (const needle of ["`/a`", "`/b`", "Shared"])
      assert.match(bullet("rule 11"), new RegExp(needle));
    assert.ok(bullet("/blog/[slug]"));
    assert.ok(bullet("src/pages/notes.md"));
    assert.ok(!limits.includes("feed.xml"));
  });

  it("a section's table has its props and docs, and leaves out render and class", () => {
    const [own, fields = ""] = between("### Hero", "## Shared parts").split(
      "\n#### Item fields: `Item`\n",
    );
    const hero = own.split("\n");
    assert.ok(
      hero.some((l) => l.includes("`title`") && l.includes("The page's h1.")),
    );
    assert.ok(
      hero.some((l) => l.includes("`items`") && l.includes("`Item[]`")),
    );
    assert.ok(!hero.some((l) => /\| `(render|class)`/.test(l)));
    // Item's own fields are not the section's props: they have a table of
    // their own under it.
    assert.ok(!hero.some((l) => l.includes("`label`")));
    assert.match(fields, /^\| Field +\| Type +\| Description +\|$/m);
    assert.match(
      fields,
      /^\| `label` +\| `string` +\| The item's label\. +\|$/m,
    );
    assert.ok(!between("### Faq", "### Hero").includes("Item fields"));
  });

  it("a CRLF page lists its sections, a BOM before the fence included", () => {
    const crlf = join(tmp, "crlf");
    const windows = (text: string) => text.replaceAll("\n", "\r\n");
    put(
      "src/layouts/BaseLayout.astro",
      "---\n---\n<main><slot /></main>\n",
      crlf,
    );
    // Hero is saved with a BOM and CRLF too: its props are still read.
    for (const [name, save] of [
      ["Hero", (text: string) => "\uFEFF" + windows(text)],
      ["Faq", (text: string) => text],
    ] as const)
      put(
        `src/components/content/${name}.astro`,
        save(
          `---\ninterface Props {\n  /** The heading. */\n  title?: string;\n}\nconst { title = "Hi" } = Astro.props;\n---\n<section>{title}</section>\n`,
        ),
        crlf,
      );
    put(
      "src/pages/index.astro",
      windows(page("Layout", "  <Hero />", hero)),
      crlf,
    );
    // Its own section, so a misread BOM page shows in the count and the text.
    put(
      "src/pages/about.astro",
      "\uFEFF" + windows(page("Layout", "  <Faq />", faq)),
      crlf,
    );
    assert.match(
      run(crlf, "docs/cms-import.md"),
      /^Wrote docs\/cms-import\.md: 2 routes, 2 sections\.$/m,
    );
    const guide = readFileSync(join(crlf, "docs/cms-import.md"), "utf8");
    assert.match(guide, /^### Hero$/m);
    assert.match(guide, /^### Faq$/m);
    const heroProps = guide.slice(guide.indexOf("### Hero")).split(/\n##/)[0];
    assert.match(
      heroProps,
      /^\| `title` +\| `string` +\| The heading\. +\|$/m,
      `a BOM and CRLF section's props are listed\n${heroProps}`,
    );
  });

  it("the first run passes the site's own Prettier: proseWrap and .editorconfig", () => {
    for (const [name, config, editor] of [
      [
        "proseWrap",
        { path: ".prettierrc", text: '{ "proseWrap": "always" }\n' },
        "",
      ],
      [
        "proseWrap and .editorconfig width",
        undefined,
        "root = true\n\n[*]\nmax_line_length = 60\n",
      ],
    ] as const) {
      const root = join(tmp, name);
      put(
        "src/layouts/BaseLayout.astro",
        "---\n---\n<main><slot /></main>\n",
        root,
      );
      put(
        "src/components/content/Hero.astro",
        `---\ninterface Props {\n  /** The heading. */\n  title?: string;\n}\n---\n<section></section>\n`,
        root,
      );
      put("src/pages/index.astro", page("Layout", "  <Hero />", hero), root);
      if (config) put(config.path, config.text, root);
      if (editor) {
        put(".editorconfig", editor, root);
        put(".prettierrc", '{ "proseWrap": "always" }\n', root);
      }
      run(root, "docs/cms-import.md");
      prettier(join(root, "docs/cms-import.md"));
      run(root, "docs/cms-import.md");
      prettier(join(root, "docs/cms-import.md"));
    }
  });

  it("end_of_line = crlf: every line ends the same way, first run and second", () => {
    const root = join(tmp, "eol");
    put(
      "src/layouts/BaseLayout.astro",
      "---\n---\n<main><slot /></main>\n",
      root,
    );
    put(
      "src/components/content/Hero.astro",
      `---\ninterface Props {\n  /** The heading. */\n  title?: string;\n}\n---\n<section></section>\n`,
      root,
    );
    put("src/pages/index.astro", page("Layout", "  <Hero />", hero), root);
    put(".editorconfig", "root = true\n\n[*]\nend_of_line = crlf\n", root);
    const file = join(root, "docs/cms-import.md");
    const lone = () => readFileSync(file, "utf8").match(/(?<!\r)\n/g);
    run(root, "docs/cms-import.md");
    assert.equal(lone(), null, "first run has only CRLF");
    prettier(file);
    // The site's own Notes, written with CRLF, are kept and still match.
    appendFileSync(file, "\r\nSee the form.\r\n");
    run(root, "docs/cms-import.md");
    assert.equal(lone(), null, "second run has only CRLF");
    assert.ok(readFileSync(file, "utf8").endsWith("\r\nSee the form.\r\n"));
    prettier(file);
    // Kept Notes with LF into a CRLF guide are joined in the same line ending.
    writeFileSync(file, "# x\n\n## Notes\n\nkept\n");
    run(root, "docs/cms-import.md");
    assert.equal(lone(), null, "LF Notes under a CRLF guide are rejoined");
    assert.ok(readFileSync(file, "utf8").endsWith("## Notes\r\n\r\nkept\r\n"));
  });

  it("each item type has a table of its own, and a field named like a prop keeps the prop's doc", () => {
    const items = join(tmp, "items");
    put(
      "src/layouts/BaseLayout.astro",
      "---\n---\n<main><slot /></main>\n",
      items,
    );
    put(
      "src/components/content/Features.astro",
      `---
export type Step = {
  /** A step's title. */
  title: string;
};

export type Feature = {
  /** The feature's own heading. */
  heading: string;
  /** Its steps, in order. */
  steps: Step[];
};

export type Note = { text: string };

interface Props {
  /** The section's heading. */
  heading?: string;
  /** The features, in order. */
  items?: Feature[];
  /** Notes below the features. */
  notes?: Note[];
  /** Links under the features. */
  links?: {
    /** A link's words. */
    label: string;
  }[];
}

const { heading, items = [] } = Astro.props;
---

<section>{heading}{items.length}</section>
`,
      items,
    );
    put(
      "src/pages/index.astro",
      page(
        "Layout",
        "  <Features />",
        `import Features from "@/components/content/Features.astro";\n`,
      ),
      items,
    );
    run(items, "docs/cms-import.md");
    const guide = readFileSync(join(items, "docs/cms-import.md"), "utf8");
    const block = guide.slice(
      guide.indexOf("### Features"),
      guide.indexOf("## Not content"),
    );
    const [own, feature = "", step = ""] = block.split(
      /\n#### Item fields: `(?:Feature|Step)`\n/,
    );
    assert.match(
      own,
      /^\| `heading` +\| `string` +\| The section's heading\. +\|$/m,
    );
    assert.match(own, /^\| `items` +\| `Feature\[\]` +\|/m);
    assert.ok(!own.includes("own heading") && !own.includes("`steps`"), own);
    assert.match(
      feature,
      /^\| `heading` +\| `string` +\| The feature's own heading\. +\|$/m,
    );
    assert.match(
      feature,
      /^\| `steps` +\| `Step\[\]` +\| Its steps, in order\./m,
    );
    assert.ok(!feature.includes("`title`"), feature);
    assert.match(step, /^\| `title` +\| `string` +\| A step's title\. +\|$/m);
    // A type written on one line can't be read, and the guide says so.
    assert.match(
      block,
      /#### Item fields: `Note`\n\nIts fields could not be read; `npm run check` says why\./,
    );
    // Nor can one typed inline, and its fields are no props.
    assert.match(
      block,
      /#### Item fields: `links: \{ … \}`\n\nIts fields could not be read; `npm run check` says why\./,
    );
    assert.ok(!own.includes("`label`"), own);
    prettier(join(items, "docs/cms-import.md"));
  });

  it("a doc comment with an emoji or *emphasis* is written as Prettier writes it", () => {
    prettier(join(site, out));
    assert.match(between("### Faq", "### Hero"), /🙂, _each_ in its own words/);
  });

  it("the shared parts list a library component's variants and where it is used", () => {
    const parts = between("## Shared parts", "## Not content");
    assert.match(parts, /`Badge`.*tone: green, quiet.*Hero/);
    // `tag` and `type` are what HTML element it is, not a look: a part with
    // nothing else is no shared part.
    assert.ok(!/\b(tag|type):/.test(parts), parts);
    assert.ok(!parts.includes("`Label`"), parts);
  });

  it("the Notes section is kept word for word, run after run", () => {
    assert.ok(text().includes("## Notes\n\nWhat the generator can't see"));
    appendFileSync(join(site, out), "\nSee the HubSpot form in Contact.\n");
    run(site, out);
    assert.ok(text().endsWith("\nSee the HubSpot form in Contact.\n"));
    const second = text();
    run(site, out);
    assert.equal(text(), second);
  });

  it("a site with no Nav or Footer has no Chrome heading", () => {
    assert.ok(!text().includes("## Chrome"));
  });

  it("what is between the sections is named, and the sections after it still appear", () => {
    const edge = join(tmp, "edge");
    for (const dir of ["layouts", "components"])
      cpSync(join(site, "src", dir), join(edge, "src", dir), {
        recursive: true,
      });
    put("src/components/misc/Plain.astro", "---\n---\n<p>Plain</p>\n", edge);
    const lib = (n: string, f: string) => `import ${n} from "${f}";\n`;
    const imports =
      hero +
      faq +
      lib("Contact", "@/components/section/Contact.astro") +
      lib("Badge", "@/components/item/Badge.astro") +
      lib("Plain", "@/components/misc/Plain.astro") +
      lib("Twice", "@/components/views/Twice.astro");
    put("src/components/views/Twice.astro", `---\n${faq}---\n<Faq />\n`, edge);
    put(
      "src/pages/stray.astro",
      page(
        "Layout",
        [
          "  <Hero />",
          "  <script>console.log('x')</script>",
          '  <script type="application/ld+json" set:html={json} />',
          "  <style>.a { color: red }</style>",
          '  <Faq slot="after" />',
          "  {items.map((i) => <p>{i}</p>)}",
          "  <Badge />",
          "  <Plain />",
          "  {/* a comment between sections */}",
          "  {// a line comment between sections",
          "  }",
          '  <Hero title={"}"} />',
          "  <Contact />",
        ].join("\n"),
        imports,
      ),
      edge,
    );
    put(
      "src/pages/brace.astro",
      page("Layout", '  <Hero title={"}"} />\n  <Faq />', imports),
      edge,
    );
    put(
      "src/pages/single.astro",
      page("Layout", "  <Hero title={'}'} />\n  <Faq />", imports),
      edge,
    );
    put(
      "src/pages/apostrophe.astro",
      page(
        "Layout",
        "  <Hero />\n  {cond && <p>Don't</p>}\n  <Faq />",
        imports,
      ),
      edge,
    );
    put(
      "src/pages/twice.astro",
      page("Layout", "  <Twice />\n  <Twice />", imports),
      edge,
    );
    put("src/pages/_draft.astro", page("Layout", "  <Hero />", imports), edge);
    put(
      "src/pages/_parts/x.astro",
      page("Layout", "  <Hero />", imports),
      edge,
    );
    put("src/pages/_hidden.md", "# hidden\n", edge);
    put("src/pages/legal.mdx", "# Legal\n", edge);
    put("src/pages/old.html", "<p>old</p>\n", edge);

    const printed = run(edge, "docs/cms-import.md");
    assert.match(printed, /: 5 routes, /);
    const guide = readFileSync(join(edge, "docs/cms-import.md"), "utf8");
    const limits = guide.slice(guide.indexOf("## Known limits"));
    const row = guide.split("\n").find((l) => l.startsWith("| `/stray`"))!;
    assert.match(row, /\| Hero · Hero · Contact\s+\|$/);
    const bullets = limits.split("\n").filter((l) => l.startsWith("- "));
    const has = (...needles: string[]) =>
      assert.ok(
        bullets.some((b) => needles.every((n) => b.includes(n))),
        `${needles.join(" + ")} in\n${limits}`,
      );
    assert.equal(bullets.filter((b) => b.includes("`<script>`")).length, 2);
    has("`/stray`", "`<style>`", "rule 5");
    has("`/stray`", "`<Faq>` with a slot", "rule 5");
    has("`/stray`", "a `{…}` expression", "rule 5");
    has("`/stray`", "`<Badge>`", "rule 5");
    has("`/stray`", "`<Plain>`", "rule 5");
    // Only the `items.map` expression: the comments render nothing.
    assert.equal(
      bullets.filter(
        (b) => b.includes("`/stray`") && b.includes("`{…}` expression"),
      ).length,
      1,
    );
    // An apostrophe in JSX text is not a string; a quoted brace is.
    for (const route of ["/apostrophe", "/single"])
      assert.match(
        guide.split("\n").find((l) => l.startsWith(`| \`${route}\``))!,
        /\| Hero · Faq\s+\|$/,
      );
    has("`/apostrophe`", "a `{…}` expression", "rule 5");
    assert.match(
      guide.split("\n").find((l) => l.startsWith("| `/brace`"))!,
      /\| Hero · Faq\s+\|$/,
    );
    has("`src/pages/legal.mdx`");
    has("`src/pages/old.html`");
    // A view drawn twice on one page is one route; and `_` files are not routes.
    assert.ok(!limits.includes("rule 11"));
    assert.ok(!guide.includes("_draft") && !guide.includes("_parts"));
    assert.ok(!guide.includes("_hidden"));
    assert.deepEqual(
      [...guide.matchAll(/^\| `([^`]+)`\s+\| `src\/pages/gm)].map((m) => m[1]),
      ["/apostrophe", "/brace", "/single", "/stray", "/twice"],
    );
    prettier(join(edge, "docs/cms-import.md"));
  });

  it("a site with no sections says so, and the file stays as Prettier writes it", () => {
    const bare = join(tmp, "bare");
    put(
      "src/layouts/BaseLayout.astro",
      "---\n---\n<main><slot /></main>\n",
      bare,
    );
    put("src/pages/index.astro", page("Layout", ""), bare);
    run(bare, "docs/cms-import.md");
    const guide = readFileSync(join(bare, "docs/cms-import.md"), "utf8");
    assert.match(guide, /## Sections\n\nNone found\.\n\n## Not content/);
    prettier(join(bare, "docs/cms-import.md"));
  });

  it("a guide with no Notes heading is not overwritten", () => {
    const hand = join(tmp, "hand");
    put(
      "src/layouts/BaseLayout.astro",
      "---\n---\n<main><slot /></main>\n",
      hand,
    );
    put("src/pages/index.astro", page("Layout", ""), hand);
    put("docs/cms-import.md", "# CMS import\n\nWritten by hand.\n", hand);
    assert.throws(
      () => run(hand, "docs/cms-import.md"),
      (e: { status: number; stderr: string }) =>
        e.status === 1 && /## Notes/.test(e.stderr),
    );
    assert.equal(
      readFileSync(join(hand, "docs/cms-import.md"), "utf8"),
      "# CMS import\n\nWritten by hand.\n",
    );
  });

  it("this repository's own pages are read, the template's sections among them", () => {
    run(repo, join(tmp, "template.md"));
    prettier(join(tmp, "template.md"));
    // A site's pages are its own; only the framework knows what they hold.
    if (!existsSync(join(repo, "packages/create-trix-astro"))) return;
    const guide = readFileSync(join(tmp, "template.md"), "utf8");
    const row = (route: string) =>
      guide.split("\n").find((l) => l.startsWith(`| \`${route}\``)) ?? "";
    assert.match(row("/"), /HeroHome/);
    assert.match(row("404"), /NotFound/);
    const heroHome = guide.slice(
      guide.indexOf("### HeroHome"),
      guide.indexOf("### NotFound"),
    );
    assert.match(heroHome, /\| `theme`/); // picked from Section
    assert.match(heroHome, /\| `heading`/); // destructured
    assert.match(
      guide.slice(guide.indexOf("## Chrome"), guide.indexOf("## Shared parts")),
      /consentLabel/,
    );
  });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`\n${passed} CMS guide checks pass.`);
