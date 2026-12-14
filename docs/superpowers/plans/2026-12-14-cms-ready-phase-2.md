# CMS-ready, phase 2: source checks and Card slots — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run check` reads the components for the proposal's four source checks (hardcoded copy, no HTML props, repeated CSS, prop docs), and `Card` takes markup in named slots instead of props, with the built output unchanged.

**Architecture:** The four checks join `scripts/conventions.ts` as rules 8–11. It gains a warnings list that prints without failing, and reads `CMS_READY` from `src/consts.ts`: the two source errors drop to warnings while it is `false`, as the built-output checks do. `Card` keeps `eyebrow`, `heading` and `text` as plain-text props and adds named slots of the same names for markup.

**Tech Stack:** Astro 7.5, TypeScript run by Node directly (`node file.ts`), Playwright-core with the system Chrome (component tests), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md` (Checks, Framework changes → Card, Phases → 2).

**Reference:** Himanshu's artifact "Trix: CMS-ready by default" (sections "Checks to add to npm run check" and "Variants over new components"), and the ads site's `e0da692` and `0de2dbb` (`flowtrix-hub/flowtrix-ad-landing-pages`, read-only). Where the plan and the artifact differ, the artifact wins unless the spec records the owner's decision.

## Global Constraints

- Worktree `/private/tmp/claude-501/s/537122411962/scratchpad/wt-cms`, branch `feat/cms-ready-2` (from `main` at `8df9b97`).
- Commit as `git -c user.name="Aditya Flowtrix" -c user.email="329493278+aditya-flowtrix@users.noreply.github.com" commit …`. No Claude attribution lines.
- No new dependencies. Plain CSS with tokens.
- The template's built output stays byte-identical (`npm run snapshot` before Task 1, `npm run snapshot:diff` after it: 61 of 61 files match).
- The template passes every new check with no warning: a new project's `npm run check` prints no CMS-ready line.
- Levels, as the spec's Checks table says: hardcoded copy → warning; no HTML props → error; repeated CSS → warning; prop docs → error. Each error is a warning while `CMS_READY` is `false`, or when `src/consts.ts` doesn't set it.
- The demo's own components (`StyleGuide*.astro`, `ComponentGallery.astro`) are not CMS content: the hardcoded-copy and class-root checks skip them.
- `npm run check`, `npm run build`, `npm run seo` and every `npm run test:*` pass at the end of each task that touches their area.
- Edit only this repository.

## Review Focus

1. A prop renamed or reached another way before it meets `set:html` (`heading: title` in the destructure, `Astro.props.heading`, a `const` built from a prop) is still flagged, and HTML from a slot (`slotContent(…)`, `Astro.slots.render(…)`) is not. Test in Task 2.
2. Hardcoded copy nested deep inside `aria-hidden="true"` or `role="img"`, with self-closing tags inside, is not flagged; a text node split over lines counts its words together; entity-only tokens (`&copy;`, `&nbsp;`) are not words. Test in Task 3.
3. Nested CSS (Trix nests `&:hover` and `@media` inside rules): a rule's own declarations are compared without its nested blocks, in any order and spacing. Test in Task 4.
4. `CMS_READY = false` with no type, or missing: errors print as warnings and the run exits 0. Test in Task 2.
5. A `Card` with a heading slot and a button: the button's hidden name reads the slot's words without its tags, and a plain-text `heading` with `&` reads `A & B` in both places. Test in Task 1.

---

### Task 1: Card takes markup in slots

**Files:**

- Modify: `src/components/item/Card.astro`, `site/src/content/docs/components/card.mdx`, `docs/components.md` (Card row), `.agents/skills/trix-upgrade/SKILL.md` ("Across 1.3.0"), `CHANGELOG.md` (Unreleased)
- Test: `tests/components.ts` (fixture `card-slots.astro` in the fixtures map, beside `img-alt.astro`)

**Interfaces:**

- Produces: `Card` props `eyebrow`, `heading`, `text` are plain text, and named slots `eyebrow`, `heading`, `text` take inline markup. A slot wins over the prop of the same name. A card with only slots counts as worded.

- [ ] **Step 1: Snapshot the template.** Run `npm run build && npm run snapshot`. Expected: `Saved 61 files`.
- [ ] **Step 2: Write the failing test** "Card prints its props as text and takes markup in slots". The fixture renders:
  - (a) `<Card heading="A & B" text="Plain" buttonLabel="Read" buttonHref="/a" />`
  - (b) `<Card buttonLabel="Read" buttonHref="/b"><Fragment slot="eyebrow">New <em>here</em></Fragment><Fragment slot="heading">Built <em>fast</em></Fragment><Fragment slot="text">One<br />two</Fragment></Card>`
  - (c) `<Card heading="<em>raw</em>" />`

  Assertions:
  - (a) the heading's text is `A & B`. The button's `.sr-only` text is `: A & B`.
  - (b) `.eyebrow_text em`, `h5 em` and `.card_content p br` exist. The `.sr-only` text is `: Built fast`.
  - (c) the heading holds no `em` element, and its text is `<em>raw</em>`.

- [ ] **Step 3: Run it to see it fail.** Run `npm run test:components`. Expected: FAIL on (b), whose slots are not read yet, and on (c), whose markup still renders.
- [ ] **Step 4: Implement** in `Card.astro`:
  - Read each slot with `Astro.slots.has(name)` and `await Astro.slots.render(name)`.
  - Pass slot HTML to `Eyebrow`, `Heading` and `Paragraph` with `set:html`, and props as text children.
  - The hidden button name has two branches, so no `set:html` ever takes a prop (Task 2 checks it). With a heading slot, `set:html` gets `": "` plus the slot's HTML with its tags stripped. Otherwise it prints `: {heading}` as text.
  - Docs: the three prop comments say "Plain text; markup goes in the slot of the same name." card.mdx replaces "accept inline markup" with the slot form and a short example. docs/components.md follows.
  - trix-upgrade gets a bullet in "Across 1.3.0": a `Card` call whose `eyebrow`, `heading` or `text` holds markup moves it to `<Fragment slot="…">`; plain text stays as a prop; adopted without asking, since the output is the same. CHANGELOG gets one bullet.
- [ ] **Step 5: Run it to see it pass.** Run `npm run test:components`. Expected: all pass. Run `npm run snapshot:diff`. Expected: `All 61 files match the snapshot.`
- [ ] **Step 6: Commit** "Give Card's markup named slots; its props are plain text".

### Task 2: Warnings, `CMS_READY`, and no HTML props (rule 8)

**Files:**

- Modify: `scripts/conventions.ts`
- Test: `tests/conventions.ts`

**Interfaces:**

- Produces, in `conventions.ts`:
  - `warnings: string[]`, printed as `CMS-ready warnings (N):` and never failing the run.
  - `cmsReady: boolean`, from `/export const CMS_READY\b[^=]*=\s*(true|false)/` in `src/consts.ts`; `false` when absent.
  - `cmsProblem(line: string): void` pushes to `problems` when `cmsReady`, else to `warnings`.
  - Later tasks use `warnings` and `cmsProblem`.

- [ ] **Step 1: Write the failing test.** Add a probe `src/components/content/HtmlProbe.astro` with:
  - (a) `set:html={heading}` from `const { heading, text: body } = Astro.props`
  - (b) `set:html={body}`
  - (c) `set:html={Astro.props.note}`
  - (d) `const shown = heading.trim()` then `set:html={shown}`
  - (e) `const html = await slotContent(Astro.slots)` then `set:html={html}`
  - (f) `<RichText set:html={body} />`

  Assert:
  - With the copied `CMS_READY: boolean = true`, the run fails and names (a)–(d) by line, each with `set:html takes the prop`. (e) and (f) are not named.
  - With the consts line rewritten to `export const CMS_READY = false;`, it exits 0, and the same four lines appear under `CMS-ready warnings`.
  - With the line removed, the same as `false`.
  - Remove the probe after.

- [ ] **Step 2: Run it to see it fail.** Run `npm run test:conventions`. Expected: FAIL, nothing flagged.
- [ ] **Step 3: Implement rule 8** over `src/components/**/*.astro`.
  - A tainted name is a local destructured from `Astro.props` (the local of a `key: local` pair), or a `const` whose initializer names a tainted name or `Astro.props`, and calls neither `slotContent(` nor `Astro.slots.render(`.
  - A `set:html={…}` whose expression names a tainted name or `Astro.props` is a finding.
  - Exempt `set:html` on `<RichText`, or on `<Fragment` directly inside `<RichText>` (rule 3's rich-text exception).
  - Message: `path:line  set:html takes the prop "<name>" — copy is plain text; markup goes in a slot (TRIX.md → CMS-ready, rule 3)`.
  - Update the header comment's rule list.
- [ ] **Step 4: Run it to see it pass.** Run `npm run test:conventions && npm run check`. Expected: both pass; check prints no `CMS-ready warnings`.
- [ ] **Step 5: Commit** "Flag set:html fed by a prop; warn instead while CMS_READY is off".

### Task 3: Hardcoded copy (rule 9, warning)

**Files:** Modify `scripts/conventions.ts`. Test `tests/conventions.ts`.

- [ ] **Step 1: Write the failing test.** Add a probe `src/components/content/CopyProbe.astro`. Its markup holds:
  - `<h2>Built for teams that ship</h2>`, which is flagged;
  - `<p>{text}</p>` and `<p>Two words</p>`, which are not;
  - `<div aria-hidden="true"><span>Sample chart label text</span><img src="/x.png" alt="" /></div>` and `<div role="img" aria-label={label}><p>Inside a mock up here</p></div>`, which are not;
  - a `{/* a comment of many words */}`, which is not;
  - `<p>&copy; {year}&nbsp;{name}</p>`, which is not;
  - and `<p>\n  Split across\n  two lines\n</p>`, which is flagged as one node.

  Also copy the probe to `src/components/content/StyleGuideProbe.astro`.

  Assert:
  - The run exits 0.
  - `CMS-ready warnings` names CopyProbe's two flagged lines, each with `hardcoded copy "…"`, and nothing else.
  - StyleGuideProbe is not named.

- [ ] **Step 2: Run it to see it fail.** Expected: FAIL, no warning.
- [ ] **Step 3: Implement rule 9** over `.astro` files in `src/components/content/`, `section/` and `global/`, minus the demo's components.
  - Drop the frontmatter, `<script>`, `<style>` and HTML comments.
  - Blank every `{…}` expression, keeping its length so lines stay true.
  - Walk the tags with a stack. Skip the subtree of any element with `aria-hidden="true"` or `role="img"`, and treat self-closing and void tags as having no subtree.
  - A text node with 3 or more words is a warning. Words are whitespace-separated tokens that are not entities.
  - Message: `path:line  hardcoded copy "<first 40 chars>" — make it a prop whose default is this text (TRIX.md → CMS-ready, rule 1)`.
- [ ] **Step 4: Run it to see it pass.** Run `npm run test:conventions && npm run check`. Expected: pass, with no warnings on the template.
- [ ] **Step 5: Commit** "Warn on hardcoded copy in content, section and chrome components".

### Task 4: Repeated CSS (rule 10, warning)

**Files:** Modify `scripts/conventions.ts`. Test `tests/conventions.ts`.

- [ ] **Step 1: Write the failing test.** Add three probes `content/PriceProbe.astro`, `content/TeamProbe.astro` and `content/FaqProbe.astro`. Each has a `<style>` with a `.<family>_badge` rule. That rule holds the same four declarations in a different order and spacing per file, plus a nested `&:hover { opacity: 0.8; }` that differs in one file.

  Assert:
  - The run exits 0.
  - `CMS-ready warnings` holds one line naming the three files, with `the same declarations`.
  - It holds one line naming `_badge` in the three files, with `compare their rules`.

  Then change one file's block to three of the four declarations. Assert the declarations line is gone and the `_badge` line stays.

  Finally, assert the unchanged template prints neither line.

- [ ] **Step 2: Run it to see it fail.** Expected: FAIL, no warning.
- [ ] **Step 3: Implement rule 10.**
  - (a) Over every `<style>` in `src/components/**/*.astro`, collect each rule's own declarations. Strip nested blocks; split on `;`; trim; lowercase the property; collapse whitespace; sort.
    - Only blocks of 3 or more declarations count, so the library's two-line focus and inverted-colour pairs pass.
    - The same block in 3 or more files is one warning: `same declarations in A, B, C — make it one component or a variant (TRIX.md → Variants over new components)`.
  - (b) Over `content/` and `section/` minus the demo's components, a class role (the part after the family's `_`, `_wrap` excepted) used by 3 or more files is one warning: `_badge in A, B, C — compare their rules; a shared part becomes a library component or a variant, a look-alike stays`.
- [ ] **Step 4: Run it to see it pass.** Run `npm run test:conventions && npm run check`. Expected: pass, with no warnings on the template. If the library itself prints one, ledger a ruling: share it in the library if it is a real copy, or tighten the rule if not, and keep the test green.
- [ ] **Step 5: Commit** "Warn on CSS repeated across three components".

### Task 5: Prop docs (rule 11)

**Files:**

- Modify: `scripts/conventions.ts`
- Test: `tests/conventions.ts`, which now also copies `scripts/props.ts` into its temporary root

**Interfaces:**

- Consumes: `readComponent(file: string): Reading` from `scripts/props.ts`, which follows `Pick<ComponentProps<typeof X>, …>`. Uses `cmsProblem` from Task 2.

- [ ] **Step 1: Write the failing test.** Add a probe `content/DocProbe.astro`. Its `interface Props` holds `/** Shown above. */ eyebrow?: string;`, an undocumented `heading?: string;`, and the `Pick` of `Section`'s `render`, with `import Section from "@/components/wrapper/Section.astro"` and `import type { ComponentProps } from "astro/types"`.

  Assert:
  - With `CMS_READY` true, the run fails, naming `DocProbe.astro` and `heading` with `no doc comment`.
  - `eyebrow` and `render` are not named.
  - With `false`, it exits 0, and the line is a warning.

- [ ] **Step 2: Run it to see it fail.** Expected: FAIL, nothing flagged.
- [ ] **Step 3: Implement rule 11.** For every `.astro` in `content/`, `section/` and `global/`, each prop that `readComponent` returns with `doc === null` goes to `cmsProblem`. Message: `path  prop "<name>" has no doc comment — one line on what it holds; the CMS import guide reads it`.
- [ ] **Step 4: Run it to see it pass.** Run `npm run test:conventions && npm run check`. Expected: pass.
- [ ] **Step 5: Commit** "Require a doc comment on every content prop".

### Task 6: The rules and checks in the docs

**Files:**

- Modify: `TRIX.md` (CMS-ready, Checks), `site/src/content/docs/guides/cms-ready.mdx`, `.agents/skills/trix-build/SKILL.md` (Finishing), `.agents/skills/trix-upgrade/SKILL.md` ("Across 1.3.0"), `CHANGELOG.md`

- [ ] **Step 1: TRIX.md → CMS-ready**, worded as the artifact has it:
  - Rule 6 adds "an FAQ's `faqPage()` included".
  - Rule 7 lists "addresses, email, legal links, CTA labels", and says chrome is rendered by the layout, never by a page.
  - A new paragraph, "What `npm run check` checks", names the four source checks, their levels and the `CMS_READY` drop. It says a shared class name alone is not a copy.
  - The guide page follows.
- [ ] **Step 2: trix-build → Finishing** says the `CMS-ready warnings` block is read before a section is called done.
- [ ] **Step 3: trix-upgrade** says an upgraded site's own components may now print CMS-ready warnings. While `CMS_READY` is `false`, none fails; list them in the report under Still open, for `/trix-cms-ready`.
- [ ] **Step 4: CHANGELOG** gets one bullet per check.
- [ ] **Step 5: Verify.** Run `npx prettier --check TRIX.md site .agents CHANGELOG.md && npm run docs:build`. Expected: pass.
- [ ] **Step 6: Commit** "Write the source checks into TRIX.md and the guides".

### Task 7: Whole-branch verification

- [ ] **Step 1: Run the full local suite** (`scratchpad/suite-cms.sh`). Expected: every step PASS, `npm run check` with no `CMS-ready warnings`, and audit-props with 0 findings.
- [ ] **Step 2: Final review.** A fresh reviewer gets the branch diff, this plan, the spec and Himanshu's artifact, and compares the result rule by rule with the artifact and the ads site's `e0da692` and `0de2dbb`.
- [ ] **Step 3: Push and open the phase 2 PR**, then stop for the owner.
