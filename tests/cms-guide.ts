#!/usr/bin/env node
/**
 * Checks `npm run cms:guide` on a small fixture site: the pages table, the
 * known limits it computes, a section's props, the shared parts, a Notes
 * section that survives every run, and the template itself.
 *
 * Usage: node tests/cms-guide.ts
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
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
const put = (path: string, text: string) => {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
};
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
    `---\ninterface Props {\n  /** The questions. */\n  questions?: string[];\n}\nconst { questions = [] } = Astro.props;\n---\n<section>{questions}</section>\n`,
  );
  put(
    "src/components/section/Contact.astro",
    `---\n---\n<section>Contact</section>\n`,
  );
  put(
    "src/components/item/Badge.astro",
    `---\ninterface Props {\n  /** The colour. */\n  tone?: "green" | "quiet";\n}\nconst { tone = "green" } = Astro.props;\n---\n<span>{tone}</span>\n`,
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
    const hero = between("### Hero", "## Shared parts").split("\n");
    assert.ok(
      hero.some((l) => l.includes("`title`") && l.includes("The page's h1.")),
    );
    assert.ok(
      hero.some((l) => l.includes("`items`") && l.includes("`Item[]`")),
    );
    assert.ok(!hero.some((l) => /\| `(render|class)`/.test(l)));
    // Item's own fields are not the section's props.
    assert.ok(!hero.some((l) => l.includes("`label`")));
  });

  it("the shared parts list a library component's variants and where it is used", () => {
    const parts = between("## Shared parts", "## Not content");
    assert.match(parts, /`Badge`.*tone: green, quiet.*Hero/);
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

  it("the template's own pages are read", () => {
    run(repo, join(tmp, "template.md"));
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
