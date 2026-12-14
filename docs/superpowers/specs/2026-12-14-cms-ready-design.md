# CMS-ready by default: design

Source: Himanshu's proposal "Trix: CMS-ready by default" (14 Dec 2026), drawn
from the ads site (ads.flowtrix.co, Trix 1.2.2). Reference implementation: the
`flowtrix-ad-landing-pages` repo, branch `pages/webflow-and-headless`: commit
`e0da692` for the refactor and `docs/cms-import.md`, the branch head `0de2dbb`
for `Badge`, `Tag` and `SectionHeader` (read only: no edits there).

## Why

A site Trix builds or converts should be ready to import into a CMS the day it
ships, with no explaining and no second pass. On the ads site that second pass
was a 30-file refactor that left the built HTML byte-identical: all structure
and content plumbing that Trix could have produced from the start.

## Decided

- The owner chose to do it exactly as the proposal says. All 11 rules apply
  to every Trix site, the three BetterCMS-shaped ones included. It is the
  default for every new project, migrations included, and is not asked: it is
  how a site is built, not what it does or how it looks.
- Every band of a page is its own section component, its copy as props, in
  `src/components/content/` (a section that owns a script in
  `src/components/section/`, as TRIX.md names them). A page writes only these,
  one after another (rule 5). TRIX.md's "Building a page", trix-build and
  trix-migrate change to match, and so does the component acceptance list,
  whose first question ("the answer has to be CSS or script") no longer holds
  for a section component. The template's home and 404 pages become section
  components.
- It ships as Trix 1.3.0, in the phases below, one pull request each, then the
  release.
- Once it ships, the held items and anything left from this proposal go into
  an artifact for Himanshu to review before any of them is started.

## Goals

- Every visible text and content image in a content, section or chrome
  component is an optional prop whose default is the design's copy.
- Pages are a run of sections with JSON-LD in the head, checked
  automatically.
- The skills that build pages (`trix-build`, `trix-import-figma`,
  `trix-migrate`) write CMS-ready sections from the first line.
- Sites built before this have a skill, `trix-cms-ready`, that converts them
  and proves the output unchanged.
- A generated import guide lists each route, its sections and their props.
- Shared parts that sites keep copying (badge, tag, section header) come from
  the library.

## Non-goals

- No BetterCMS code in Trix: no adapters, sync or editor integration.
- The hardcoded-copy check starts as a warning (the proposal's "warn first,
  fail later"). Phase 6 makes it an error while `CMS_READY` is `true`, once
  phase 3's skills write clean output (the proposal's step 6).
- No client site is converted from here. Sites run `trix-cms-ready`
  themselves.

## Anti-goals

- A site must look exactly as it did. The built HTML stays identical except
  where a phase names a change (Breadcrumbs' JSON-LD moving into the head).
- No CMS is imposed. The rules make a site importable; they choose nothing.

## The rules (TRIX.md)

A new section, "CMS-ready", after "Building a page". It replaces the line
"Text that varies from one use to the next is a prop; text that never varies
is written into the component" (TRIX.md, "What the props are"). The rules are
the proposal's, worded in TRIX.md's voice:

1. All visible copy is a prop: every heading, paragraph, label, button label
   and link, list item, caption, stat and content image (`src` and `alt`) in
   a content, section or chrome component. Each prop is optional, and its
   default is the design's copy, so a page that passes nothing renders the
   design exactly.
2. Repeated items are one array prop, typed with an exported item type. Never
   numbered props (`card1Title`).
3. No HTML in a copy prop. A heading with a muted part, an accent part or a
   line break gets one string prop per part. Never `set:html` for copy.
   Rich text from a CMS rich-text field is the exception: it goes through
   `RichText`, as rich text, not as a copy prop.
4. One root per section. A section component renders exactly one root
   element, and its `<script>` goes inside that root, before the closing tag.
5. A page is a run of sections. Inside the layout, a page writes only section
   components, one after another: no loose markup, `<script>`, `<style>` or
   `slot=` child between them.
6. JSON-LD lives in the head. Components never print structured data; the
   page builds it with `src/utils/schema.ts` and passes it to the layout's
   `schema` prop.
7. Chrome takes props too. `Nav` and `Footer` expose their copy as props with
   defaults.
8. Decoration is marked, not modelled. Illustrations and mock-ups are
   `aria-hidden` or `role="img"` with a label prop. Nothing inside them is a
   CMS field.
9. Scripts read counts from the DOM. Never hardcode how many items there are.
10. Visuals survive content changes. Glows, masks and backgrounds scale with
    their container, not with the design's exact text length.
11. A shared view takes a page id. When one view component renders several
    routes, each route passes its own page id down (`bcmsPage` for
    BetterCMS). Documented, not checked.

Plus the proposal's "variants over new components" working rule, added to
TRIX.md's component guidance: same content with a different look is a
variant; different content is its own component; a part used in three or
more places becomes shared; a variant changes only the look; bespoke CSS only
for what is truly unique to one section.

## Checks

The proposal puts these in `npm run check`. That command builds nothing and
runs before the build in CI, so a check that reads `dist/` would read nothing
or a stale build there. The checks that read the built site therefore join
`npm run seo` (`scripts/seo/audit.ts`), which runs after every build, loads
every built page in Chrome, and already counts h1s and finds images without
alt. Checks that
read source join `scripts/conventions.ts` (`npm run check`). Both run in CI
today, so nothing new is wired.

| Check             | Runs in             | Fails when                                                                                                                                                 | Level   |
| ----------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Sections only     | `seo` (built HTML)  | `<main>` has a child that is not a `<section>`, a sibling `<script>` included                                                                              | error   |
| JSON-LD in head   | `seo`               | an `application/ld+json` script sits inside `<body>`                                                                                                       | error   |
| One h1            | `seo`               | zero h1s (already an error) or more than one (today a warning; becomes an error)                                                                           | error   |
| Content image alt | `seo`               | an `<img>` with empty `alt` outside `[aria-hidden="true"]` or `[role="img"]`                                                                               | error   |
| Hardcoded copy    | `check` (templates) | a text node of 3+ words in `src/components/content/`, `section/` or `global/` markup, outside `aria-hidden` or `role="img"`, that is not a `{}` expression | warning |
| No HTML props     | `check`             | `set:html` takes a value from `Astro.props` in a component (`RichText`'s rich text excepted, rule 3)                                                       | error   |
| Repeated CSS      | `check`             | the same declaration block, or the same class root such as `_badge`, in three or more components                                                           | warning |
| Prop docs         | `check`             | a prop of a content, section or chrome component has no doc comment (the proposal lists it among the checks; `audit-props` reports it but runs in no gate) | error   |

The two source errors follow `CMS_READY` like the built-output checks: while
it is `false` they warn. A shared class root alone is not a copy (the
proposal's "count copies by comparing rule bodies, not class names"), so that
half of the repeated-CSS warning says to compare the rules before merging.

**`CMS_READY`, a switch for existing sites.** A new setting in
`src/consts.ts`, `true` in the template. While it is `false`, the
built-output checks above report warnings instead of errors. `/trix-upgrade`
brings it into an existing site as `false`, so an upgrade never turns a
working site's CI red, and says so in its report. `trix-cms-ready` sets it to
`true` once the site passes. This switch is how the site is built, not one of
the owner's choices, so it is not asked.

**When the owner keeps what a check rejects.** A migration keeps its source's
headings and alt text unless the owner says yes to a change (TRIX.md, the
owner's choices). If the owner keeps two h1s or an empty alt on content,
`CMS_READY` stays `false`: the checks warn, nothing fails, and `PROJECT.md`
records why. `trix-cms-ready` sets `CMS_READY` to `true` only when every check
passes. No new marking scheme.

**Where the checks don't apply.** The demo pages (`/style-guide`,
`/components`) and the docs site (`site/`, audited in CI with
`--dir site/dist`) are not CMS content. The audit skips the CMS-ready group
for the demo routes, and for the docs site through a flag. Which flag is the
builder's call.

**Snapshot.** `npm run snapshot` copies `dist/` aside; `npm run snapshot:diff`
builds again and diffs file by file, failing on any difference. It is a
refactoring tool used by `trix-cms-ready` and the skills, not part of
`npm run check`.

## Framework changes

- **Breadcrumbs** stops printing JSON-LD in the body. A page that wants the
  trail passes `breadcrumbList()` to the layout's `schema`. Its `schema` prop
  is removed; the upgrade report names every page that relied on it.
- **Nav** takes its links (an array of `{ label, href }`) and an optional
  call to action. **Footer** takes its links, legal links and copyright line.
  Defaults reproduce today's output exactly, the demo links included while
  `DEMO_PAGES` is on.
- **Img** adds `aria-hidden="true"` when its `alt` is empty, as it is on
  ornament. The image was already silent to screen readers, so nothing a
  visitor meets changes, and the "Content image alt" check then reads `Img`'s
  ornament as marked decoration. TRIX.md's alt rule stays as it is. `Card`'s
  image without `imageAlt` goes through the same path. This is a named
  change to the built HTML.
- **Card** stops taking markup in `eyebrow`, `heading` and `text`, which it
  prints with `set:html` today. Those props become plain text, and markup
  (an accent, a line break) goes in named slots of the same names. A slot is
  not a prop, so rule 3 holds, and the output stays identical.
  `/trix-upgrade` rewrites any call that passes markup into the slot form.
  This moves into phase 2, with the check that would otherwise fail on Card.
- **The library** is audited against rules 3 and 4, and anything else that
  breaks them is fixed.

## Skills

- `trix-build` and `trix-import-figma`: each section is built with its copy as
  props from the first line, defaults taken from the design. The 11 rules join
  their checklists, and the new checks run before a section is called done.
  A component inventory step comes before a page is built: map each design
  element to an existing component or variant, and list only the misses as
  new.
- `trix-migrate`: the same, for converted sites. The old site's copy becomes
  prop defaults, not markup.
- `trix-cms`: a short "Importing into a CMS" reference pointing at the rules.
- **New `trix-cms-ready`**: an audit-and-fix pass for sites built before
  1.3.0. It runs the checks, lists each section's hardcoded copy, converts it
  to props, proves the output unchanged with the snapshot diff, then sets
  `CMS_READY` to `true` and records an "Import-ready" decision in
  `PROJECT.md`, as the ads site did. It gets its `.claude/skills` link and its line in
  `AGENTS.md`.

## Import guide

`npm run cms:guide` writes `docs/cms-import.md` in a site: each route, its
sections in order, and each section's props with their docs (from
`scripts/props.ts`). It reads the page templates, the top-level components
inside the layout, and lists dynamic routes by their file pattern. The ads
site's hand-written `docs/cms-import.md` (`0de2dbb`) is the model for its
layout: a pages table (route, file, sections in order), a note that page SEO
goes to the CMS's page fields, the structure rules, each section's props, the
shared parts with their variants, what is not content, and known limits.

## Shared components

- **Badge**, with tone and size variants and a `live` dot (the ads site's
  is the reference: `tone` green, quiet or amber; `size` md or sm; `live`).
  Trix has no status colours, so two roles join every theme in `themes.css`:
  a positive one (green) and a caution one (amber), each a background and
  text pair. The contrast check covers them and the style guide shows them.
  Badge's tones are green, quiet and amber, and Tag's green and neutral,
  as on the ads site, drawn from those roles. Only a Badge or Tag with a
  tone uses them, so no existing site changes.
- **Tag**, with a tone variant (green and neutral on the ads site), as its
  own component, as the proposal asks. `Eyebrow`'s existing `tag` variant
  stays as it is.
- **SectionHeader**, as built on the ads site: a layout wrapper with an
  `align` variant (split or centred) that holds the section's eyebrow,
  heading and text in its slot. The section component passes its own copy
  props into those children, so rule 1 holds.

Each gets its docs page. The ads site's three are the reference
implementation.

## Phases

1. The rules in TRIX.md, `CMS_READY`, the built-output checks, Breadcrumbs,
   Nav and Footer props, and the snapshot scripts. Trix's own pages pass.
2. The source checks (hardcoded copy, no HTML props, repeated CSS, prop docs),
   and Card's markup moving into slots.
3. The skills: `trix-build`, `trix-import-figma` with the inventory step,
   `trix-migrate`, and the `trix-cms` reference.
4. `trix-cms-ready` and the import guide.
5. Badge, Tag, SectionHeader, and the library audit.
6. The hardcoded-copy check becomes an error while `CMS_READY` is `true`;
   release 1.3.0, then the review artifact for Himanshu.

Each phase updates its docs site pages, `CHANGELOG.md` (Unreleased) and its
tests: `tests/seo.ts` for every built-output check, `tests/conventions.ts`
for every source check, `tests/components.ts` for Nav, Footer and the new
components, and `tests/create.ts` for the template.

## Left to the builder

- The exact prop names on Nav and Footer, within rule 7.
- How the import guide reads a page, within "top-level components inside the
  layout".
- The flag that skips the CMS-ready group for the docs site.
- The wording of every check's message.
