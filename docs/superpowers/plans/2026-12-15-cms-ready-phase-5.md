# CMS-ready by default, phase 5: Badge, Tag, SectionHeader and the library audit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The three parts sites keep copying (a status badge, an uppercase tag, a section header) come from the library, the library is audited against rules 3 and 4, and the prop reader lists an item type's fields on their own.

**Architecture:** Two status roles (positive, caution) join every theme and the contrast check. `Badge` and `Tag` go in `src/components/typography/` beside `Eyebrow`, and `SectionHeader` in `src/components/wrapper/`, written the Trix way (root `_wrap`, variants as bare classes, tokens and roles only) with the ads site's three as the reference for what they do. `scripts/props.ts` stops merging a referenced object type's fields into a component's props, so the import guide and the prop-docs check read them per type.

**Tech Stack:** Astro 7 components, plain CSS in `@layer components`, Node test scripts (`tests/*.ts`, Chrome through `scripts/measure/browser.ts`).

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md` → Shared components, Framework changes ("The library is audited against rules 3 and 4"), Phases (5). The proposal is `/private/tmp/claude-501/s/537122411962/scratchpad/artifact/cms-ready.txt` (lines 96–135).

**Reference (read only):** the ads site's parts at `0de2dbb`, copied to `/private/tmp/claude-501/s/537122411962/scratchpad/ads-ref/0de2dbb/{Badge,Tag,SectionHeader}.astro`. They show what each part does. Their CSS (hex, `rgba`, BEM classes, desktop-first media queries) is not Trix's and is not copied.

## Global Constraints

- Read `AGENTS.md`, then `TRIX.md` → Components you build yourself and the new component checklist, before writing a component. Prefix Astro commands with `npx`.
- A library component: `render` first, documented `/** Set \`false\` to output nothing. */`; root class ends in `_wrap`; a variant is a bare class beside the root, and the default variant adds none; CSS in the component's `<style is:global>`inside`@layer components`; other attributes pass to the root.
- No px, hex, `rgba()` or `clamp()` in a component; colours are theme roles, never palette swatches; media queries are mobile first, `@media (width >= 48rem)`.
- No new dependencies. Edit only this repository; the ads repository stays read only.
- Never hand-edit `src/styles/generated/`, `design/tokens/` or `docs/tokens.md`: change `tokens.css` or `themes.css` and run `npm run tokens`.
- Built output changes only on the demo pages (`/style-guide`, `/components`), in the CSS bundle, and in Tabs' `<noscript>` (Task 3). `index.html` and `404.html` may differ only in asset file names.
- Each task adds its component's docs page, its row in `docs/components.md`, and its own bullet under `CHANGELOG.md` → Unreleased.
- `npm run check` (0 errors, no `CMS-ready warnings` block), `npm run build`, `npm run docs:build` and `node .agents/skills/trix-audit-props/audit-props.mjs` (0 findings) pass after every task.
- Commit as `git -c user.name="Aditya Flowtrix" -c user.email="329493278+aditya-flowtrix@users.noreply.github.com" commit`, with no `Co-Authored-By` or other AI attribution line.

## Review Focus

1. A Badge or Tag inside a nested theme (a dark section on a light page, a brand section) takes that theme's roles, not the page's. Pinned in Task 1.
2. Empty copy from a CMS (`<Badge>{""}</Badge>`, `<Tag>{undefined}</Tag>`) prints nothing, not an empty pill. Pinned in Task 1.
3. A long label in a narrow column wraps inside it instead of pushing past it. Pinned in Task 1.
4. A split SectionHeader with no action, or with a two-button `ButtonWrapper`: the title keeps the width, the buttons stay on one line beside it. Pinned in Task 2.
5. Right to left: a split header's action sits on the left; a live Badge's dot comes before its text. Pinned in Tasks 1 and 2.

---

### Task 1: Status roles, Badge and Tag

**Files:**

- Modify: `src/styles/tokens.css` (palette; new group `Components — badge`; `Components — tag` gains padding), `src/styles/themes.css` (four roles in each of the three blocks)
- Create: `src/components/typography/Badge.astro`, `src/components/typography/Tag.astro`
- Create: `site/src/content/docs/components/badge.mdx` (order 24), `site/src/content/docs/components/tag.mdx` (order 25)
- Modify: `docs/components.md` → Typography (two rows), `src/components/content/StyleGuideComponents.astro` (a sample of each tone beside `<Eyebrow variant="tag">`), `TRIX.md` → Colour and components, `CHANGELOG.md`
- Test: `tests/components.ts`

**Interfaces:**

- Produces: roles `--positive-background`, `--positive-text`, `--caution-background`, `--caution-text`; `Badge` props `render?`, `tone?: "green" | "quiet" | "amber"` (default `"green"`), `size?: "main" | "small"` (default `"main"`), `live?: boolean`; `Tag` props `render?`, `tone?: "green" | "neutral"` (default `"green"`), `tag?: "span" | "li"` (default `"span"`). Both take their text in the default slot.

- [ ] **Step 1: Write the failing tests** in `tests/components.ts`. Add a page `badge-tag.astro` to `pages` with ids the tests read: badges `#b-green`, `#b-quiet`, `#b-amber`, `#b-small`, `#b-live`; tags `#t-green`, `#t-neutral`, `#t-li` (inside a `<ul>`); the same green badge inside `.theme-dark` (`#b-dark`) and `.theme-brand` (`#b-brand`); `<Badge>{""}</Badge>`, `<Tag>{undefined}</Tag>` and `<Badge render={false}>x</Badge>` inside `#empty`; a 40-word badge and tag inside a `width: 12rem` wrapper `#narrow`; and a live badge inside `dir="rtl"` (`#b-rtl`), set as the existing right-to-left tests set it. Tests:
  - `"Badge: a tone, a size and a live dot are classes beside the root"`: `#b-green` is a `span.badge_wrap` with no other class; `#b-amber` adds `amber`, `#b-quiet` `quiet`, `#b-small` `small`, `#b-live` `live`; `#b-live`'s `::before` has `content` other than `none`; computed `background-color` of green, quiet and amber are three different values.
  - `"Tag: green or neutral, as a span or a list item"`: `#t-green` is `span.tag_wrap`, `#t-neutral` adds `neutral`, `#t-li` is an `li.tag_wrap`.
  - `"Badge and Tag take the roles of the theme around them"`: `#b-dark`'s computed `color` equals `--positive-text` read on its parent, and differs from `#b-green`'s; the same for `#b-brand`.
  - `"an empty Badge or Tag prints nothing"`: `#empty` has no element children.
  - `"a long Badge or Tag wraps inside a narrow column"`: each one's `getBoundingClientRect().right` ≤ `#narrow`'s.
  - `"right to left: a live Badge's dot comes before its text"`: in `#b-rtl` the dot is right of the text (the `::before`'s inline start), checked by comparing the badge's right edge to its text's (a `Range` over the text node).
- [ ] **Step 2: Run** `node tests/components.ts`. Expected: these FAIL (the components don't exist yet); every other test still passes.
- [ ] **Step 3: Add the palette swatches and roles.** In `tokens.css`, after `--brand-text`: `--green-100: #dcfce4; --green-300: #57e07d; --green-800: #136b2e; --amber-100: #fdf1d8; --amber-300: #e8b04a; --amber-800: #7a4f06;` (300s are the ads site's green and amber). In `themes.css`, after each block's `--tag-text`: light and brand set `--positive-background: var(--green-100); --positive-text: var(--green-800); --caution-background: var(--amber-100); --caution-text: var(--amber-800);`; dark sets `--positive-background: color-mix(in lab, var(--green-300) 15%, transparent); --positive-text: var(--green-300); --caution-background: color-mix(in lab, var(--amber-300) 14%, transparent); --caution-text: var(--amber-300);`. The contrast check in `scripts/conventions.ts` picks up any `X-text` on `X-background` pair by itself; these measure 6.0, 6.4, 9.0 and 8.1 to 1. Add `/* Components — badge */ --badge-radius: var(--radius-xsmall); --badge-padding-block: 0.25em; --badge-padding-inline: 0.5em;` after the tag group, and `--tag-padding-block: 0.25em; --tag-padding-inline: 0.65em;` to `Components — tag`. Run `npm run tokens`.
- [ ] **Step 4: Write `Badge.astro` and `Tag.astro`.** Like `Eyebrow`, each reads its slot with `slotContent` and prints nothing when it is empty or `render` is false. Badge: `<span class="badge_wrap …">`, `text-style-xsmall`, weight `var(--primary-semibold)`, `inline-flex` with a small gap, `max-width: 100%`, padding and radius from its tokens; green uses the positive roles, amber the caution roles; quiet recedes the way TRIX.md → Colour and components says (`color: var(--text-2)`, background `color-mix(in lab, currentcolor 8%, transparent)`); `.small` scales both paddings by 0.75 and 0.875; `.live::before` is a dot of `0.5em` in `var(--positive-text)` with a `0.25em` ring of the same at 18%. Tag: `text-style-eyebrow` (uppercase, as on the ads site), padding from its tokens, `--tag-radius`; green as Badge's green; neutral as Badge's quiet. Prop docs name the decision, not the values (TRIX.md, `trix-audit-props`).
- [ ] **Step 5: Docs.** Each page opens with a live example of every tone (and Badge's sizes and live dot), says which roles and tokens set its look, that its text is a slot so a section passes its own copy prop into it (rule 1), and that Tag is a component of its own while `Eyebrow`'s `tag` variant stays; ends with `<Props of="typography/Badge" />` (`typography/Tag`). Add the two `docs/components.md` rows, the style guide samples, a TRIX.md sentence naming the two roles beside `--button-*` and the fifth component token group (`Components — badge`), and the CHANGELOG bullet.
- [ ] **Step 6: Run** `node tests/components.ts && npm run check && npm run docs:build && node .agents/skills/trix-audit-props/audit-props.mjs`. Expected: all pass, the contrast check reporting nothing for the new pairs.
- [ ] **Step 7: Commit** — `Badge and Tag, with positive and caution roles in every theme`.

### Task 2: SectionHeader

**Files:**

- Create: `src/components/wrapper/SectionHeader.astro`, `site/src/content/docs/components/section-header.mdx` (order 16)
- Modify: `docs/components.md` → Layout (one row), `src/components/content/ComponentGallery.astro` (one demo of each `align`), `CHANGELOG.md`
- Test: `tests/components.ts`

**Interfaces:**

- Produces: `SectionHeader` props `render?`, `align?: "split" | "centered"` (default `"split"`), `HTMLAttributes<"header">` to the root; children in the default slot.

- [ ] **Step 1: Write the failing tests.** Add a page `section-header.astro` with: `#split` (a `<div>` holding `Eyebrow`, `Heading`, `Paragraph`, then a `Button`), `#split-bare` (the title `<div>` alone), `#split-two` (the title `<div>`, then a `ButtonWrapper` of two buttons), `#centered` (`Eyebrow`, `Heading`, `Paragraph` directly), and `#split-rtl` (like `#split`, right to left). Tests at 1280px unless stated:
  - `"SectionHeader split: the action beside the title, bottoms aligned; stacked on a phone"`: root is `header.section-header_wrap`; the button's left > the title's right; their bottoms within 1px. At 390px: the button's top ≥ the title's bottom, both left edges equal.
  - `"SectionHeader split with no action or two buttons"`: `#split-bare`'s title is as wide as the header; in `#split-two` both buttons share one top and sit right of the title.
  - `"SectionHeader centered: centred from 48rem, left on a phone"`: `#centered` has class `centered`; at 1280 its heading's `text-align` is `center` and its Eyebrow's centre is the header's centre (±1px); at 390 the eyebrow's left equals the header's left.
  - `"SectionHeader trims the margin above its first text and below its last"`: the first text's top equals the header's top, and the last text's bottom its bottom, in `#split` and `#centered`.
  - `"right to left: a split header's action is on the left"`: in `#split-rtl` the button's right < the title's left.
- [ ] **Step 2: Run** `node tests/components.ts`. Expected: these FAIL.
- [ ] **Step 3: Write `SectionHeader.astro`.** A `<header>` that holds layout only, as on the ads site. Split: a column with `gap: var(--space-6)` and `align-items: start`; from 48rem a row, `align-items: end`, `justify-content: space-between`, a `.button_wrap` or `.button-wrapper` child `flex: none`. Centered: block flow, so the text keeps its rhythm margins; from 48rem `text-align: center` and `--_alignment: center` (which centres `Eyebrow` and `ButtonWrapper`, as in `ContentWrapper`'s `centered`). Both trim the first and last margins as `patterns.css`'s `.margin-trim` does, on the header's children and on a split's title block's.
- [ ] **Step 4: Docs.** Live examples of both aligns; say it holds no copy (the section passes its own props into the children, rule 1), that a split wants the title block in one element so the action can sit beside it, and that a centred header aligns left on a phone, as on the ads site. Gallery demos, the `docs/components.md` row, the CHANGELOG bullet.
- [ ] **Step 5: Run** the Task 1 Step 6 commands. Expected: all pass.
- [ ] **Step 6: Commit** — `SectionHeader: a section's title block beside its action, or centred`.

### Task 3: The library against rules 3 and 4

**Files:**

- Modify: `src/components/interactive/Tabs.astro` (the `<noscript>` at line ~107 moves inside the root), `CHANGELOG.md`
- Test: `tests/components.ts`

Found when planning: every `set:html` in `src/components` takes slot content, a constant or JSON (rule 3 holds, and phase 2's check guards it). Every component renders one root except: `Icon` and `Img`, whose two roots are exclusive branches (one prints); `Reveal`, `JsonLd` and `BaseHead`, which print scripts or head tags; and `Tabs`, whose `<noscript>` prints beside its root, and even with `render={false}`. Component `<script>`s are bundled into the head, so none sits in a section.

- [ ] **Step 1: Write the failing test** `"Tabs: its noscript is inside its root, and render false prints none"`: on the existing tabs pages, every `noscript` on the page has a `.tabs_wrap` ancestor; add a page with `<Tabs render={false}>…</Tabs>` and assert it has no `noscript`.
- [ ] **Step 2: Run** `node tests/components.ts`. Expected: FAIL.
- [ ] **Step 3: Move** the `<noscript>` block inside the root element, last, so it prints only with the component.
- [ ] **Step 4: Run** `node tests/components.ts && npm run check && npm run build`. Expected: pass. Then the CHANGELOG bullet: the library was checked against rules 3 and 4, and Tabs' `<noscript>` now prints inside it and only with it.
- [ ] **Step 5: Commit** — `Tabs prints its noscript inside its root, and not at all when render is false`.

### Task 4: An item type's fields, read on their own

**Files:**

- Modify: `scripts/props.ts`, `scripts/cms/guide.ts` (`propsTable`, ~line 215), `scripts/conventions.ts` (rule 11, ~line 633), `src/utils/nav.ts` (doc comments on `NavItem`'s fields), `CHANGELOG.md`
- Test: `tests/props.ts`, `tests/cms-guide.ts`, `tests/conventions.ts`

**Interfaces:**

- Produces: `Reading` gains `items: { name: string; fields: Prop[] }[]`. An object type declared in the frontmatter, or imported with `import type { X } from "…"` (`@/` is `src/`, or a relative path), is an item type when a prop line names it in its type (`X`, `X[]`, `Array<X>`, `X | undefined`), including another item type's prop lines. Its fields go to `items`, in declaration order, and never into `props`. Declarations composed into `Props` (`A & B & {…}`, as in `Button`) merge as today. A literal alias (`type Size = "a" | "b"`) is no item type. Only `readComponent` resolves imports; `parseProps` reads one source.

- [ ] **Step 1: Write the failing tests.**
  - `tests/props.ts`: from a source string with `export type Step = { /** A step's title. */ title: string }`, `export type Feature = { /** The feature's heading. */ heading: string; steps: Step[] }`, `type Size = "a" | "b"` and `type Props = { /** The section's heading. */ heading?: string; items?: Feature[]; sizes?: Size[]; id?: string }`: `props` names are `heading, items, sizes, id`; `heading`'s doc is `"The section's heading."`; `items` is `[{ name: "Feature", fields: heading, steps }, { name: "Step", fields: title }]`. In the framework only (as the file's HeroHome block), `readComponent("src/components/global/Nav.astro").items` is `[{ name: "NavItem", fields: label, href }]`.
  - `tests/cms-guide.ts`: the existing item-fields test reads `#### Item fields: \`Item\``in place of`#### Item fields`; a fixture section with two item types and a field named like a section prop shows both tables, each with its own fields and docs, and the section's table shows its own `heading` doc, not the item's.
  - `tests/conventions.ts`: a probe section whose exported item type has a field with no doc fails while `CMS_READY` is on, with `<File>.astro  field "<field>" of <Type> has no doc comment — one line on what it holds; the CMS import guide reads it`.
- [ ] **Step 2: Run** `npm run test:props; npm run test:cms-guide; npm run test:conventions`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement** in `scripts/props.ts`; then `propsTable` prints the props (less `render` and `class`) and one `#### Item fields: \`<Name>\``table per item, and drops the destructure-subtraction and its`ponytail:`note; rule 11 checks item fields too. Doc`NavItem`'s fields in `src/utils/nav.ts`.
- [ ] **Step 4: Run** `npm run test:props && npm run test:cms-guide && npm run test:conventions && npm run check && npm run docs:build && node .agents/skills/trix-audit-props/audit-props.mjs`. Expected: pass; the docs site's props tables unchanged (no library component declares an item type besides Nav's and Footer's import).
- [ ] **Step 5: CHANGELOG** bullet (the guide gives each item type its own table; the prop-docs check reads item fields; a field named like a prop keeps its own doc). **Commit** — `The prop reader keeps an item type's fields apart from the props`.

### Task 5: Point the guidance at the shared parts, and verify the branch

**Files:**

- Modify: `TRIX.md` (the "variants over new components" rule), `.agents/skills/trix-cms-ready/SKILL.md` (step 6, repeated CSS)

- [ ] **Step 1:** TRIX.md's variants rule names `Badge`, `Tag` and `SectionHeader` as the library's parts for what sites copy most. trix-cms-ready's step 6 says a true copy of a badge, tag or section header belongs in that part, still listed under Still open since moving it changes the CSS the snapshot proves.
- [ ] **Step 2:** `npm run format:check` clean (untracked scratch folders such as `.superpowers/` and `.trix/` aside).
- [ ] **Step 3:** Run every command `.github/workflows/ci.yml` runs, `tests/browsers.ts` included (its contrast pass reads the new samples), plus `node .agents/skills/trix-audit-props/audit-props.mjs`. Expected: all pass.
- [ ] **Step 4:** `npm run build && node scripts/snapshot.ts diff` against the snapshot taken before Task 1. Expected: it lists only the CSS bundle, `style-guide.html`, `components.html`, and pages that differ only in asset file names; a word diff (`git diff --no-index --word-diff=porcelain`) of each other page shows only those names.
- [ ] **Step 5: Commit** — `Point TRIX.md and trix-cms-ready at Badge, Tag and SectionHeader`.

## Decisions taken for the owner to confirm

- **Trix's words over the ads site's.** `size` is `main | small` (as `Button`'s), `align` is `split | centered` (as `ContentWrapper`'s `centered`), Tag's element prop is `tag` (as `Eyebrow`'s), and Badge's and Tag's text is a slot (as `Eyebrow`'s), since `label` means a button's spoken name in Trix. Tones keep the spec's names: green, quiet, amber; green, neutral.
- **Quiet and neutral recede from `currentcolor`**, TRIX.md's recipe, rather than reusing the solid `--tag-*` roles; only positive and caution are new roles.
- **A centred SectionHeader aligns left on a phone**, as the reference does.
- **The reader fix was parked for this phase** in phases 2 and 4, so it is Task 4 here.
