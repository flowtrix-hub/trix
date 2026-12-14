# CMS-ready, phase 3: the skills — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The skills that build and convert pages (`trix-build`, `trix-import-figma`, `trix-migrate`) write CMS-ready sections from the first line. Each takes an inventory before it builds, keeps the 11 rules in its checklist, and runs the checks before a section is called done. `trix-cms` gains its "Importing into a CMS" reference. The two generators Trix ships, the CMS scaffold and the consent templates, follow the rules too.

**Architecture:** Mostly skill and docs text.

- TRIX.md gains the inventory step beside "Variants over new components". The three skills each carry the same 11-line CMS-ready checklist, pointing at TRIX.md for the detail.
- Two code changes:
  - `scripts/cms/write.ts --scaffold` writes a content block per collection, and the page writes only that block (rule 5).
  - `Footer` gains a `consentLabel` prop, and the consent template's copy becomes props (rule 7), so `trix-consent` adds no hardcoded markup.
- One more task sweeps the phase 2 leftovers named in PR 39.

**Tech Stack:** Astro 7.5, TypeScript run by Node directly (`node file.ts`), Playwright-core with the system Chrome (component tests), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md` (Decided, Skills, Phases → 3).

**Reference:** Himanshu's artifact "Trix: CMS-ready by default" (Skill changes; Variants over new components, items 1 and 4), and the ads site's `docs/cms-import.md` at `0de2dbb` (`flowtrix-hub/flowtrix-ad-landing-pages`, read-only; a copy is at `/private/tmp/claude-501/s/537122411962/scratchpad/ads-ref/cms-import.md`). Where the plan and the artifact differ, the artifact wins unless the spec records the owner's decision.

**Beyond the artifact's skill list:** three tasks come from its rules rather than from its skill list.

- Task 4: the CMS scaffold breaks rule 5 today.
- Task 6: `trix-consent` writes hardcoded copy into the Footer and the banner, against rules 1 and 7.
- Task 7: the leftovers PR 39 deferred, including the artifact's own `__badge` example.

## Global Constraints

- Worktree `/private/tmp/claude-501/s/537122411962/scratchpad/wt-cms`, branch `feat/cms-ready-3` (from `main` at `f19c3ca`).
- Commit as `git -c user.name="Aditya Flowtrix" -c user.email="329493278+aditya-flowtrix@users.noreply.github.com" commit …`. No Claude attribution lines.
- Skills are edited in `.agents/skills/` (`.claude/skills/` only links to them). No new dependencies.
- CMS-ready is not asked: "It is the default for every new project, migrations included, and is not asked: it is how a site is built, not what it does or how it looks."
- A migration keeps its source's headings and alt text unless the owner says yes. "If the owner keeps two h1s or an empty alt on content, `CMS_READY` stays `false`: the checks warn, nothing fails, and `PROJECT.md` records why."
- The template's built output stays byte-identical (`npm run snapshot` before Task 1; `npm run snapshot:diff` at the end: every file matches). `Footer` without `consentLabel` and `ConsentBanner` without new props render exactly as today.
- The template passes every check with no warning: `npm run check` prints no `CMS-ready warnings` line. A site with the consent templates installed prints none either.
- Docs voice: plain and direct, in Trix's own words. A changed component prop updates its page under `site/src/content/docs/components/`, `CHANGELOG.md` (Unreleased) and, for a site upgrading, `.agents/skills/trix-upgrade/SKILL.md` → "Across 1.3.0".
- `npm run check`, `npm run build` and every `npm run test:*` that a task touches pass at the end of that task. Edit only this repository.

## The CMS-ready checklist

Tasks 1–3 put this block, verbatim, into each skill's checklist. Each line is one rule; `TRIX.md` → CMS-ready has the detail.

```markdown
- [ ] All visible copy and every content image is an optional prop, its default the design's copy.
- [ ] Repeated items are one array prop, typed with an exported item type.
- [ ] No prop holds HTML: one string prop per styled part, and `set:html` never takes copy.
- [ ] The section renders one root element, its `<script>` inside it.
- [ ] The page writes only section components, one after another.
- [ ] JSON-LD goes through the layout's `schema`; no component prints it.
- [ ] Nav and Footer take their copy as props, and the layout renders them.
- [ ] Decoration is `aria-hidden`, or `role="img"` with a label prop.
- [ ] Scripts read how many items there are from the DOM.
- [ ] Glows, masks and backgrounds scale with their container, not the copy's length.
- [ ] A view that several routes share takes each route's page id.
- [ ] `npm run check` prints no CMS-ready warning left to clear, and `npm run seo` passes.
```

## Review Focus

1. A migration whose source has two h1s, or an empty alt on a content image: the skill keeps them, leaves `CMS_READY` `false` and records why in `PROJECT.md`, rather than setting it `true` and letting `seo` fail, or quietly fixing the source. Text in Task 3.
2. A collection whose image field has a key that isn't an identifier (`"hero image"`), or that has no image field: the scaffolded content block still builds, and every prop has a doc comment. Test in Task 4.
3. A scaffold run where the content block already exists, because the site has edited it: the block is kept, not overwritten. Test in Task 4.
4. `Footer` with `consentLabel` and an empty `links` list: the reopen button still renders, hidden until the consent script shows it. Test in Task 6.
5. The consent templates installed with `CMS_READY` `true`: `npm run check` prints no CMS-ready line, and `verify.ts` still finds "Cookie settings" by default. Test in Task 6.

---

### Task 1: trix-build, and the inventory in TRIX.md

**Files:**

- Modify: `TRIX.md` (CMS-ready, after "Variants over new components"), `site/src/content/docs/guides/cms-ready.mdx`, `.agents/skills/trix-build/SKILL.md` (divergence 1 or 7, Finishing), `.agents/skills/trix-build/evals/evals.json`, `CHANGELOG.md`

**Interfaces:**

- Produces: the TRIX.md paragraph "**Take inventory before building a page.**", which Tasks 2 and 3 point at by that name.

- [ ] **Step 1: TRIX.md.** After "Variants over new components", add "**Take inventory before building a page.**" It says:
  - map each element of the design or source to an existing library component or one of its variants;
  - list only what nothing covers as new, each with a one-line reason;
  - a part that shows up in three or more places becomes a shared component.

  The guide page gets the same paragraph.

- [ ] **Step 2: trix-build.**
  - Add the inventory as the step before a page is built, pointing at TRIX.md.
  - Make each band a content block built with its copy as props from the first line, defaults from the design. Divergence 1 already says most of this; tighten rather than repeat.
  - In Finishing, put the CMS-ready checklist (verbatim, above) before the look-at-it paragraph, and keep the existing warnings paragraph.
- [ ] **Step 3: Eval.** Add id 8 `cms-ready-section` to `evals.json`.
  - Prompt: "Build a features section from the design: a heading, a short intro and three feature cards, each with an icon, a title and a line of text."
  - Assertions:
    - a content block in `src/components/content/`;
    - every visible string is a prop whose default is the design's copy;
    - the cards are one array prop with an exported item type;
    - every prop has a doc comment;
    - the page writes only that block;
    - `npm run check` prints no CMS-ready line.
- [ ] **Step 4: CHANGELOG.** One bullet: the build skills take an inventory and write copy as props from the start (Tasks 2–3 extend it).
- [ ] **Step 5: Verify.** Run `npx prettier --check TRIX.md site .agents CHANGELOG.md && node -e "JSON.parse(require('fs').readFileSync('.agents/skills/trix-build/evals/evals.json'))" && npm run docs:build`. Expected: pass.
- [ ] **Step 6: Commit** "Take inventory before building; trix-build writes CMS-ready sections".

### Task 2: trix-import-figma

**Files:**

- Modify: `.agents/skills/trix-import-figma/SKILL.md` (Building the page, Checking against the design, The report), `site/src/content/docs/guides/designers-and-figma.mdx`

**Interfaces:**

- Consumes: TRIX.md "**Take inventory before building a page.**" (Task 1); the CMS-ready checklist.

- [ ] **Step 1: Building the page.** Open the section with the inventory. Map each frame's elements to library parts or variants before any markup, pointing at TRIX.md, and list only the misses under New components (the report's row already exists). Then say:
  - Each band is a content block in `src/components/content/`. Its copy is props whose defaults are the frame's text, verbatim.
  - Repeated items are one array prop.
  - A heading with a muted or accent part gets one prop per part.
  - Illustrations and mock-ups are `aria-hidden`, or `role="img"` with a label prop.

  Keep the existing "The library comes first" paragraph; merge rather than duplicate.

- [ ] **Step 2: Checking against the design.** Add the CMS-ready checklist, verbatim, after the measuring steps, with `npm run check` and `npm run seo` named as the checks run before a section is called done.
- [ ] **Step 3: The report.** Still open also lists any CMS-ready warning left, with why. The count stays at seven lists.
- [ ] **Step 4: Guide page.** `designers-and-figma.mdx` gets one short paragraph: a Figma import builds each section with its copy as props, so the page can be handed to a CMS.
- [ ] **Step 5: Verify.** `npx prettier --check .agents site && npm run docs:build`. Expected: pass.
- [ ] **Step 6: Commit** "trix-import-figma takes inventory and writes copy as props".

### Task 3: trix-migrate

**Files:**

- Modify: `.agents/skills/trix-migrate/SKILL.md` (The source stays as it was, The component list, Assembling a page, Pilot sign-off, Markup fixes, Forms, CMS content), `.agents/skills/trix-migrate/references/*.md` where they write copy into markup, `.agents/skills/trix-migrate/evals/evals.json`, `site/src/content/docs/guides/migrating-a-site.mdx`

**Interfaces:**

- Consumes: TRIX.md "**Take inventory before building a page.**" (Task 1); the checklist; `references/importing.md` (Task 5, by path only; write the link now).

- [ ] **Step 1: The source stays as it was.**
  - CMS-ready is how the rebuild is built, not one of the owner's choices, so it is never asked.
  - The source's copy becomes prop defaults, never markup.
  - Add the kept-exception rule from the spec, quoted in Global Constraints: if the owner keeps two h1s or an empty alt on content, `CMS_READY` stays `false`, and `PROJECT.md` → Decisions records why.
- [ ] **Step 2: The component list and Assembling a page.**
  - Each distinct block becomes a content block (in `section/` when its code acts on the section element), with its copy as props.
  - A page writes only those blocks, one after another, and the library parts go inside the blocks.
  - Replace "A block with CSS or script of its own becomes a custom component": every band is a content block now.
  - Add the inventory, pointing at TRIX.md.
- [ ] **Step 3: Markup fixes.**
  - "A CMS detail page sits in an `<article>`" becomes "inside its section", so `<main>` still holds only sections.
  - After the heading paragraph, add: two h1s kept from the source keep `CMS_READY` `false` (Step 1).
- [ ] **Step 4: Forms.** A form's labels, placeholders and messages are props of the content block that holds it. A field's name and value stay as the source has them.
- [ ] **Step 5: Pilot sign-off.** Add the CMS-ready checklist, verbatim, to the checklist. The sign-off passes with an owner-kept exception recorded.
- [ ] **Step 6: CMS content.** One line pointing at `trix-cms` → `references/importing.md` for what makes the site importable.
- [ ] **Step 7: References.** Grep `references/*.md` for advice that copies text into markup ("text", "copy", "content" near "markup" or "component"). Make each place say that copy becomes a prop default. Name every place changed in the report.
- [ ] **Step 8: Eval.** Add a `cms-ready-block` case.
  - Prompt: "Rebuild the source's testimonials block."
  - Assertions:
    - a content block whose quotes are one array prop, defaults the source's text verbatim;
    - the page writes only blocks;
    - no hardcoded copy;
    - `CMS_READY` untouched unless an owner-kept exception sets it `false`, with the reason in `PROJECT.md`.
- [ ] **Step 9: Guide page.** `migrating-a-site.mdx` gets a short paragraph: the rebuild is CMS-ready, the source's copy becomes prop defaults, and kept exceptions leave `CMS_READY` off.
- [ ] **Step 10: Verify.** `npx prettier --check .agents site && node -e "JSON.parse(require('fs').readFileSync('.agents/skills/trix-migrate/evals/evals.json'))" && npm run docs:build`. Expected: pass.
- [ ] **Step 11: Commit** "trix-migrate rebuilds each block CMS-ready, the source's copy as defaults".

### Task 4: The CMS scaffold writes a content block

**Files:**

- Modify: `scripts/cms/write.ts` (page scaffold, ~line 570; header comment), `.agents/skills/trix-cms/SKILL.md` (4. Pages), `site/src/content/docs/guides/moving-a-cms.mdx` if it shows the scaffold, `CHANGELOG.md`
- Test: `tests/cms.ts` (beside "write: redirects for the moved collection, a page scaffold")

**Interfaces:**

- Produces: `src/components/content/<Name>Entry.astro`, written only where missing. `<Name>` is the collection key in PascalCase (`blog` → `BlogEntry`, `case-studies` → `CaseStudiesEntry`). Its props, each with a doc comment:
  - `heading: string`;
  - `image?: { src; alt: string }`, with `src` typed as `Img`'s own `src`, only when the collection has an image field;
  - `trail`, typed as `Breadcrumbs`' own `items`.

  The body is the default slot, rendered inside `RichText`. The block renders `Section` → `Breadcrumbs items={trail}`, `Heading tag="h1"`, the `Img` when there is one, and the body.

- The page keeps everything it computes today (paths, description, schema, trail), and its layout holds only `<NameEntry heading={…} image={…} trail={trail}><Content /></NameEntry>`.

- [ ] **Step 1: Write the failing tests.**
  - The scaffold writes `src/components/content/BlogEntry.astro`, and the page's layout holds only `<BlogEntry`.
  - The block's props `heading`, `image` and `trail` each have a doc comment.
  - A collection whose image field is `"hero image"` builds.
  - A collection with no image field gets a block without `image`.
  - A second run with an edited `BlogEntry.astro` keeps the edit.

  Keep the existing breadcrumb-trail test passing.

- [ ] **Step 2: Run** `npm run test:cms`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the block writer in `write.ts`, next to the page writer, and slim the page.
- [ ] **Step 4: Run** `npm run test:cms && npm run check`. Expected: pass.
- [ ] **Step 5: Docs.**
  - trix-cms step 4 says the scaffold writes a content block and a page holding only it. Rule 5 is why. Add a site's own labels to the block as props.
  - CHANGELOG bullet.
  - trix-upgrade "Across 1.3.0": pages a site already scaffolded stay as they are; `/trix-cms-ready` converts them.
- [ ] **Step 6: Commit** "Scaffold a content block for each collection; the page writes only it".

### Task 5: trix-cms → "Importing into a CMS"

**Files:**

- Create: `.agents/skills/trix-cms/references/importing.md`
- Modify: `.agents/skills/trix-cms/SKILL.md` (a pointer in "0. Decide where the content lives", beside the headless guide), `site/src/content/docs/guides/moving-a-cms.mdx` and `headless-cms.mdx` (one pointer line each)

**Interfaces:**

- Consumes: Task 4's block. `references/importing.md` is the path Task 3 links.

- [ ] **Step 1: Write `references/importing.md`**, short (about a screen), following the ads guide's order, as the spec describes the import guide. It covers:
  - what makes a Trix site importable: the 11 rules, by name, pointing at TRIX.md → CMS-ready;
  - `CMS_READY` and the checks that prove it (`npm run check`, `npm run seo`);
  - how a CMS models the site:
    - each route is a page;
    - its sections in order are the page's blocks;
    - each section's props are the block's fields;
    - an array prop is a repeatable field;
    - a slot or `RichText` is a rich-text field;
    - chrome is the global layout;
    - page SEO goes to the CMS's own page fields;
  - what is not content: decoration, `aria-hidden`, `role="img"` mock-ups;
  - a shared view passes each route's page id (rule 11);
  - collection pages (Task 4's content block).

  Where the import guide is generated (phase 4) is not written yet; leave no forward reference.

- [ ] **Step 2: Pointers.** SKILL.md and the two guide pages each link it in one line.
- [ ] **Step 3: Verify.** `npx prettier --check .agents site && npm run docs:build`. Expected: pass.
- [ ] **Step 4: Commit** "Add trix-cms's Importing into a CMS reference".

### Task 6: Consent copy as props

**Files:**

- Modify: `src/components/global/Footer.astro`, `.agents/skills/trix-consent/templates/ConsentBanner.astro`, `.agents/skills/trix-consent/SKILL.md` (Build steps 2–3, Later changes), `.agents/skills/trix-consent/evals/evals.json`, `site/src/content/docs/components/footer.mdx`, `site/src/content/docs/guides/cookie-consent.mdx`, `docs/components.md` (Footer row), `.agents/skills/trix-upgrade/SKILL.md`, `CHANGELOG.md`
- Test: `tests/components.ts` (a Footer fixture), `tests/consent.ts`

**Interfaces:**

- Produces: `Footer`'s `consentLabel?: string`, documented "Label of the button that reopens the cookie settings, set by `/trix-consent`. Unset, there is none."
  - When set, the last item of `.footer_links` is `<li hidden data-consent-open><button type="button" class="footer_link" data-modal-open="consent-settings">{consentLabel}</button></li>`, exactly the markup the skill writes by hand today.
  - The list renders even when `links` is empty.
- Produces: `ConsentBanner` copy props. Each is optional, documented, and defaults to today's text verbatim:
  - `policyLabel` ("Privacy policy")
  - `rejectLabel` ("Reject all")
  - `acceptLabel` ("Accept all")
  - `chooseLabel` ("Choose cookies")
  - `optOutLabel` ("Do not sell or share my data")
  - `privacyLabel` ("Privacy settings")
  - `panelHeading` ("Cookie settings", which is also the Modal's `label`)
  - `panelText`
  - `reviewLabel`
  - `saveLabel` ("Save choices")

  A visible string the list misses follows the same `<what>Label` pattern and is named in the report. Strings the script writes are listed in the report, not converted, as the ads guide's known limits do.

- [ ] **Step 1: Write the failing tests.**
  - `tests/components.ts`:
    - `Footer consentLabel="Cookie settings"` renders the hidden reopen button as the last links item;
    - with `links={[]}`, the button still renders;
    - without the prop, the output is unchanged.
  - `tests/consent.ts`:
    - the scratch project passes `consentLabel` to `<Footer>` instead of editing `Footer.astro`;
    - `npm run check` in it prints no `CMS-ready warnings` line;
    - `verify.ts` still passes.
- [ ] **Step 2: Run** `npm run test:components && npm run test:consent`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement** the Footer prop and the ConsentBanner props.
- [ ] **Step 4: Run** `npm run test:components && npm run test:consent && npm run check && node .agents/skills/trix-audit-props/audit-props.mjs`. Expected: pass.
- [ ] **Step 5: Skill and docs.**
  - trix-consent build step 3 passes `consentLabel` to `<Footer>` in `BaseLayout`, replacing the hand-written `<li>`.
  - Step 2 names the banner's copy props.
  - The eval's expected output follows.
  - Update `footer.mdx`, `cookie-consent.mdx` and `docs/components.md`.
  - trix-upgrade "Across 1.3.0": a consent site's hand-added `<li data-consent-open>` in `Footer.astro` becomes `consentLabel` with the site's own wording. The site's `ConsentBanner` copy moves into its props, its wording kept.
  - CHANGELOG bullet.
- [ ] **Step 6: Commit** "Take the consent copy as props: Footer's consentLabel and the banner's labels".

### Task 7: Phase 2 leftovers

**Files:**

- Modify: `TRIX.md`, `site/src/content/docs/guides/cms-ready.mdx`, `site/src/content/docs/guides/testing.mdx`, `scripts/conventions.ts` (rule 10b)
- Test: `tests/conventions.ts`, `tests/components.ts`

- [ ] **Step 1: Docs.**
  - The inline-object example (`links?: { label: string; href: string }[]`, TRIX.md ~702, cms-ready.mdx ~65) becomes a multi-line exported item type, which is what the prop reader reads.
  - Rule 1 or 7 ties "chrome component" to `src/components/global/`.
  - `testing.mdx`'s list of what `npm run check` covers adds the source checks.
  - The two summaries that say "while `CMS_READY` is `false`" add "or unset".
- [ ] **Step 2: Failing tests.**
  - Rule 10b: `hero__badge`, `cta__badge` and `price_badge` in three content components give one `_badge`-role warning. Find the real role text in the code.
  - Card: a prop and a slot of the same name render the slot's markup only; a card with slots and no `buttonLabel` counts as worded.
  - Pick: a probe source component with an undocumented prop that a probe picks is named by rule 11.
- [ ] **Step 3: Run** `npm run test:conventions && npm run test:components`. Expected: the 10b and Pick tests FAIL. The Card tests may pass at once, because they pin existing behaviour; say so.
- [ ] **Step 4: Implement** BEM roles in rule 10b: `__?` before the role, the same role either way, `_wrap`/`__wrap` excepted.
- [ ] **Step 5: Run** `npm run test:conventions && npm run test:components && npm run check && npx prettier --check TRIX.md site scripts tests && npm run docs:build`. Expected: pass, no CMS-ready line.
- [ ] **Step 6: Commit** "Sweep the phase 2 leftovers: BEM roles, the docs' examples, two tests".

### Task 8: Whole-branch verification

- [ ] **Step 1:** Run the full suite (`bash /private/tmp/claude-501/s/537122411962/scratchpad/suite-cms.sh`). Expected: 17 of 17 PASS.
- [ ] **Step 2:** Run `npm run snapshot:diff` against the snapshot taken before Task 1. Expected: no file changed.
- [ ] **Step 3:** Run the final review on the most capable model, with the artifact and the ads guide, then do its single fix wave.
- [ ] **Step 4:** Push `feat/cms-ready-3`, unset its upstream, open the PR with no attribution, and stop for the owner.
