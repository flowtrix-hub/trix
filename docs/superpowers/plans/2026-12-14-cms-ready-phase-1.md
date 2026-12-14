# CMS-ready, phase 1: rules and built-output checks — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trix states the CMS-ready rules, checks a built site against them, and its own template follows them, with every page's output unchanged except for the two named changes.

**Architecture:** The built-output checks join the SEO audit, which already loads each built page in Chrome. A new `CMS_READY` setting in `src/consts.ts` makes them errors (true) or warnings (false). A snapshot script proves refactors change nothing. Nav, Footer and the template's two pages take their copy as props.

**Tech Stack:** Astro 7.5, TypeScript run by Node directly (`node file.ts`), Playwright-core with the system Chrome (tests), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md`

## Global Constraints

- Work in the worktree `/private/tmp/claude-501/s/537122411962/scratchpad/wt-cms`, branch `feat/cms-ready`.
- Commit as `git -c user.name="Aditya Flowtrix" -c user.email="329493278+aditya-flowtrix@users.noreply.github.com" commit …`. No Claude attribution lines.
- No new dependencies. CSS is plain CSS with tokens; no px; media queries only on breakpoint tokens.
- Built output stays byte-identical except for two named changes: `Img` with an empty `alt` gains `aria-hidden="true"`, and `Breadcrumbs` no longer prints JSON-LD in the body.
- `npm run check`, `npm run build`, `npm run seo` and every `npm run test:*` pass at the end of each task that touches their area.
- Edit only this repository.

## Review Focus

1. The audit run where there is no Trix project (cwd without `src/consts.ts`, e.g. a `--url` audit of a source site): the CMS-ready group is skipped entirely. Test in Task 2.
2. A page with no `<main>` (a plain HTML file): no "between sections" finding and no crash. Test in Task 2.
3. `CMS_READY` written without a type (`export const CMS_READY = false;`): read as false. Test in Task 2.
4. An `Img` with a real `alt`: no `aria-hidden`. Test in Task 3.
5. `Nav links={[]}`: the page builds and the menu holds no links. Test in Task 5.

---

### Task 1: Snapshot scripts

**Files:**

- Create: `scripts/snapshot.ts`, `tests/snapshot.ts`
- Modify: `package.json` (scripts), `.github/workflows/ci.yml` (one step after `test:seo`)

**Interfaces:**

- Produces: `node scripts/snapshot.ts save [--dist dist] [--to .trix/snapshot]` copies the build aside. `node scripts/snapshot.ts diff [--dist dist] [--to .trix/snapshot]` exits 0 when every file is identical, 1 on any difference (one line per file: `changed: <path>`, `added: <path>`, `removed: <path>`), 2 when there is no snapshot. npm scripts: `"snapshot": "node scripts/snapshot.ts save"`, `"snapshot:diff": "npm run build && node scripts/snapshot.ts diff"`, `"test:snapshot": "node tests/snapshot.ts"`.

- [ ] **Step 1: Write `tests/snapshot.ts`** in the style of `tests/seo.ts` (a scratch folder from `mkdtempSync`, `spawnSync` with `cwd` there):

```ts
// a fake build: dist/index.html "a", dist/x/y.css "b"
assert.equal(run("save").status, 0);
assert.equal(run("diff").status, 0, "an unchanged build matches");
writeFileSync(join(dist, "x/y.css"), "c");
writeFileSync(join(dist, "new.html"), "n");
rmSync(join(dist, "index.html"));
const r = run("diff");
assert.equal(r.status, 1);
assert.match(r.stdout, /changed: x\/y\.css/);
assert.match(r.stdout, /added: new\.html/);
assert.match(r.stdout, /removed: index\.html/);
assert.equal(run("diff", "--to", "nowhere").status, 2, "no snapshot");
```

- [ ] **Step 2:** `node tests/snapshot.ts` fails: the script does not exist.
- [ ] **Step 3: Implement `scripts/snapshot.ts`** with `args()` from `scripts/measure/browser.ts`, `cpSync` for save (replacing an old snapshot) and a byte comparison of both file lists for diff.
- [ ] **Step 4:** `node tests/snapshot.ts` passes; add the npm scripts and the CI step `- run: npm run test:snapshot`.
- [ ] **Step 5: Commit** "Add snapshot and snapshot:diff to prove a refactor changes no output".

### Task 2: `CMS_READY` and the built-output checks

**Files:**

- Modify: `src/consts.ts` (new setting after `NOINDEX_ROUTES`), `scripts/seo/audit.ts`, `tests/seo.ts`, `.github/workflows/ci.yml` (`node scripts/seo/audit.ts --dir site/dist --cms off`)

**Interfaces:**

- Produces: `export const CMS_READY: boolean = true;` in `src/consts.ts`, doc comment: the CMS-ready checks in `npm run seo` fail while true and warn while false; `/trix-upgrade` brings it in false and `/trix-cms-ready` sets it true.
- Produces: audit flag `--cms off`, which skips the group. The audit reads `src/consts.ts` from `process.cwd()` with `/export const CMS_READY\b[^=]*=\s*(true|false)/`. No file or no match: the group is skipped.
- Produces: three new `Page` fields collected in the existing `page.evaluate`: `mainChildren: string[]` (each child of `main` that is not a `SECTION`, as `tag` or `tag.firstClass`), `ldInBody: number` (`body script[type="application/ld+json"]`), `emptyAltContent: string[]` (sources of `img[alt=""]` with no ancestor `[aria-hidden="true"], [role="img"]`).
- The group skips `/style-guide`, `/components` and paths under them. Its level is `error` when `CMS_READY` is true and `warning` when false. Findings: `<main> holds <x> between its sections — a page is a run of sections`; `<n> JSON-LD block(s) in <body> — structured data goes in the head`; `content image with empty alt: <file>`. More than one h1 becomes an error while `CMS_READY` is true and stays a warning otherwise.

- [ ] **Step 1: Write the tests** in `tests/seo.ts`: a scratch project folder `cms/` with `src/consts.ts` and a `dist/` holding a page with `<main><section></section><div class="x"></div><script></script></main>`, a JSON-LD block in `<body>`, `<img alt="" src="a.png">`, `<span aria-hidden="true"><img alt="" src="b.png"></span>` and two h1s. A helper `levelsFor(constsLine, ...flags)` returns the level of each finding by issue.

```ts
const on = levelsFor("export const CMS_READY: boolean = true;");
assert.equal(on.between, "error");
assert.match(on.betweenIssue, /div\.x/);
assert.equal(on.ldInBody, "error");
assert.equal(on.emptyAlt, "error");
assert.match(on.emptyAltIssue, /a\.png/);
assert.ok(!/b\.png/.test(on.all), "decoration is skipped");
assert.equal(on.h1, "error");
const off = levelsFor("export const CMS_READY = false;"); // no type: Review Focus 3
assert.equal(off.between, "warning");
assert.equal(off.h1, "warning");
assert.equal(levelsFor(null).between, undefined, "no consts: skipped"); // Review Focus 1
assert.equal(
  levelsFor("export const CMS_READY: boolean = true;", "--cms", "off").between,
  undefined,
);
// The existing `site/` pages have no <main>: Review Focus 2
assert.ok(
  !findingsOf("site").some((f) => /between its sections/.test(f.issue)),
);
```

- [ ] **Step 2:** `npm run test:seo` fails on the new assertions.
- [ ] **Step 3: Implement** the fields, the consts reader, the flag and the group in `scripts/seo/audit.ts`. Update its header comment (usage and the list of checks) and `tests/seo.ts`'s header.
- [ ] **Step 4:** `npm run test:seo` passes. `npm run build && npm run seo` passes on the template. The CI line for the docs site has `--cms off`.
- [ ] **Step 5: Commit** "Check a built site's sections, JSON-LD and content images (CMS_READY)".

### Task 3: `Img` marks its ornament

**Files:**

- Modify: `src/components/media/Img.astro` (both the `<img>` and `<Image>` branches), `tests/components.ts`, `site/src/content/docs/components/img.mdx`

**Interfaces:**

- Produces: `"aria-hidden": alt ? undefined : "true"`, placed before `...passed` so a caller's own attribute still wins. `Card` without `imageAlt` inherits it through `Img`.

- [ ] **Step 1: Write the test** `"an Img without alt is hidden as ornament; one with alt is not"`: a page `img-alt.astro` with `<Img src={…} />` and `<Img src={…} alt="A dome" />` from a fixture asset.

```ts
assert.equal(
  await page.locator("img").nth(0).getAttribute("aria-hidden"),
  "true",
);
assert.equal(await page.locator("img").nth(0).getAttribute("alt"), "");
assert.equal(
  await page.locator("img").nth(1).getAttribute("aria-hidden"),
  null,
); // Review Focus 4
```

- [ ] **Step 2:** `npm run test:components` fails on the first assertion.
- [ ] **Step 3: Implement** the attribute in both branches.
- [ ] **Step 4:** `npm run test:components` passes. Add one sentence to `img.mdx` under alt text.
- [ ] **Step 5: Commit** "Mark an Img without alt as ornament for screen readers".

### Task 4: Breadcrumbs' trail goes in the head

**Files:**

- Modify: `src/utils/schema.ts`, `src/components/global/Breadcrumbs.astro`, `src/components/content/ComponentGallery.astro` (its `<Breadcrumbs>` call and the page's `schema`), `site/src/content/docs/components/breadcrumbs.mdx`, `site/src/content/docs/guides/seo.mdx` (line 25), `tests/components.ts`

**Interfaces:**

- Produces: `export function breadcrumbTrail(items: { label: string; href?: string }[], url: URL): Schema` in `src/utils/schema.ts`: the mapping `Breadcrumbs` does today (the last step without `href` gets `pagePath(url)`), returned through `breadcrumbList`. Breadcrumbs loses its `schema` prop and the `JsonLd` import; a page passes `breadcrumbTrail(items, Astro.url)` to the layout's `schema`.

- [ ] **Step 1: Write the test** `"Breadcrumbs prints no JSON-LD; the page's head carries the trail"`: a page `breadcrumbs-head.astro` passing `schema={[breadcrumbTrail(items, Astro.url)]}` and rendering `<Breadcrumbs items={items} />`.

```ts
assert.equal(
  await page.locator('body script[type="application/ld+json"]').count(),
  0,
);
const ld = JSON.parse(
  await page
    .locator('head script[type="application/ld+json"]')
    .first()
    .textContent(),
);
assert.equal(ld["@type"], "BreadcrumbList");
assert.equal(
  ld.itemListElement.at(-1).item,
  `${siteUrl}/test/breadcrumbs-head`,
);
```

- [ ] **Step 2:** `npm run test:components` fails: `breadcrumbTrail` is not exported.
- [ ] **Step 3: Implement**, and move the demo gallery's trail into its page `schema`.
- [ ] **Step 4:** `npm run check && npm run test:components` pass. Update the two docs pages: the trail now goes to the layout's `schema` through `breadcrumbTrail`.
- [ ] **Step 5: Commit** "Put the breadcrumb trail's JSON-LD in the head".

### Task 5: Nav and Footer take their copy as props

**Files:**

- Create: `src/utils/nav.ts`
- Modify: `src/components/global/Nav.astro`, `src/components/global/Footer.astro`, `tests/components.ts`, `site/src/content/docs/components/nav.mdx`, `site/src/content/docs/components/footer.mdx`

**Interfaces:**

- Produces in `src/utils/nav.ts`: `export type NavItem = { label: string; href: string }` and `export function defaultLinks(): NavItem[]`, returning Home, then Style Guide and Components while `DEMO_PAGES` is on (today's links, in today's order).
- Nav: `links?: NavItem[]` (default `defaultLinks()`), `menuLabel?: string` (default `"Menu"`, the toggle's `aria-label`), `cta?: NavItem` (default none; when given, a `Button element="link"` after `.nav_links`, inside `.nav_menu`). Footer: `links?: NavItem[]` (default `defaultLinks()`), `legal?: NavItem[]` (default `[]`; when non-empty, a list in `footer_bottom` with class `footer_legal`), `copyright?: string` (default `SITE_NAME`; the line stays `© <year> <copyright>`). Prop order: `render` first. Every prop has a one-line doc comment.

- [ ] **Step 1: Write the tests** `"Nav and Footer render their default links unchanged, and take others"` and `"a Nav with no links still builds"`: pages `chrome-default.astro` (no props), `chrome-custom.astro` (`links=[{label:"Pricing",href:"/pricing"}]`, `menuLabel="Open menu"`, `cta={{label:"Book a call",href:"/book"}}`, Footer `legal=[{label:"Privacy",href:"/privacy"}]`, `copyright="Acme"`), `chrome-empty.astro` (`links={[]}`).

```ts
// default: exactly today's links
assert.deepEqual(await page.locator(".nav_links a").allTextContents(), [
  "Home",
  "Style Guide",
  "Components",
]);
// custom
assert.deepEqual(await page.locator(".nav_links a").allTextContents(), [
  "Pricing",
]);
assert.equal(
  await page.locator(".nav_toggle").getAttribute("aria-label"),
  "Open menu",
);
assert.equal(
  await page
    .locator(".nav_menu")
    .getByRole("link", { name: "Book a call" })
    .getAttribute("href"),
  "/book",
);
assert.deepEqual(await page.locator(".footer_legal a").allTextContents(), [
  "Privacy",
]);
assert.match(await page.locator(".footer_copyright").textContent(), /Acme/);
// empty: Review Focus 5
assert.equal(await page.locator(".nav_links a").count(), 0);
```

- [ ] **Step 2:** `npm run test:components` fails on the custom page.
- [ ] **Step 3: Implement.** Before editing: `npm run build && npm run snapshot`.
- [ ] **Step 4:** `npm run snapshot:diff` reports no difference, `npm run test:components` and `node .agents/skills/trix-audit-props/audit-props.mjs` pass. Document the new props' purpose in `nav.mdx` and `footer.mdx` (the props table regenerates itself).
- [ ] **Step 5: Commit** "Give Nav and Footer their copy as props".

### Task 6: The template's pages become section components

**Files:**

- Create: `src/components/content/HeroHome.astro`, `src/components/content/NotFound.astro`
- Modify: `src/pages/index.astro`, `src/pages/404.astro`

**Interfaces:**

- Both take `Pick<ComponentProps<typeof Section>, "render" | "theme" | "paddingTop" | "paddingBottom">` as TRIX.md's example shows, plus their copy:
  - `HeroHome`: `heading?: string` (default `"Trix Framework"`), `eyebrow?: string` (default `` `v${pkg.trix.version}` ``). Default paddings `"even"`. It holds today's Section, ContentWrapper, Icon and background SVG, with the same classes and style.
  - `NotFound`: `heading?: string` (`"Nothing at this address"`), `text?: string` (today's paragraph), `buttonLabel?: string` (`"Back to home"`), `buttonHref?: string` (`"/"`). Default paddings `"navoverlap"`.
- The pages keep their `Layout` props (`schema`, `title`, `description`, `overlap`) and hold only `<HeroHome />` or `<NotFound />`.

- [ ] **Step 1:** `npm run build && npm run snapshot` on the commit before this task.
- [ ] **Step 2: Implement** both components and the two pages.
- [ ] **Step 3:** `npm run snapshot:diff` reports no difference. `npm run check`, `npm run seo` and `npm run test:create` pass.
- [ ] **Step 4: Commit** "Build the template's home and 404 pages from section components".

### Task 7: The rules, in TRIX.md, the docs and the upgrade skill

**Files:**

- Modify: `TRIX.md`, `.agents/skills/trix-build/SKILL.md` (points 1 and 7 only), `.agents/skills/trix-upgrade/SKILL.md`, `site/src/content/docs/guides/seo.mdx`, `CHANGELOG.md`
- Create: `site/src/content/docs/guides/cms-ready.mdx`

**Content (from the spec, verbatim where it gives wording):**

- TRIX.md: a new `## CMS-ready` section after `## Building a page`, with the spec's 11 rules and its variants rule. In "What the props are", the line "Text that varies from one use to the next is a prop; text that never varies is written into the component" becomes a pointer to rule 1. "Building a page": the tips example becomes a content block (`TipsGrid`) whose copy is props, used on the page as `<TipsGrid />`, and the paragraph "A bespoke component earns its place… is never grounds for one" says instead that every band of a page is a content block in `src/components/content/`, composed from the library's parts. "Components you build yourself": the content block row says it holds one band's copy as props. Component acceptance list, first item: a content block holds its band's copy as props; any other component must hold CSS or script. `## Checks`: the CMS-ready group in `npm run seo` and `CMS_READY`.
- trix-build points 1 and 7: one sentence each pointing to TRIX.md → CMS-ready (the full skill rework is phase 3).
- trix-upgrade: in the merge step, `CMS_READY` comes into an existing site as `false`, with a line in the report pointing to `/trix-cms-ready` (phase 4). Two named changes for the report: `Breadcrumbs` loses `schema` (remove the attribute from each call; where it was on, pass `breadcrumbTrail(items, Astro.url)` to the layout's `schema`), and `Img` without `alt` gains `aria-hidden`.
- `cms-ready.mdx`: why, the 11 rules, the checks and what they read, `CMS_READY`, and the snapshot scripts. Frontmatter like the other guides.
- CHANGELOG `## Unreleased`: one bullet each for the rules, the checks with `CMS_READY`, the snapshot scripts, Nav and Footer props, Breadcrumbs' trail in the head, and Img's ornament.

- [ ] **Step 1: Write** the edits above.
- [ ] **Step 2:** `npm run format:check`, `npm run docs:build` and `npm run test:conventions` pass.
- [ ] **Step 3: Commit** "Write the CMS-ready rules into TRIX.md and the docs".

### Task 8: Whole-branch verification

- [ ] **Step 1:** Run the full local suite (`npm ci`, `format:check`, `check`, `build`, `seo`, `docs:build`, every `test:*` including the new `test:snapshot`, and `audit-props`).
- [ ] **Step 2:** Look at the home page and the 404 at 390px and 1440px in the browser, against the snapshot screenshots taken before Task 5: no visible change.
- [ ] **Step 3:** Push the branch, open the phase 1 pull request, and stop for the owner's review.
