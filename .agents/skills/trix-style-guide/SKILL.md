---
name: trix-style-guide
description: >-
  Build or rebuild a project's Trix design system — typography, colors,
  themes, spacing, radius, breakpoints, fonts, brand assets — from any source:
  a live site on any platform (Webflow with Client-First, a utility system or no
  framework; Framer; WordPress; Wix; Squarespace; hand-built), a code export,
  platform variables, or nothing but a design. Use when starting a migration,
  setting up a new project's style guide, when a source has no style guide and
  one must be derived, or when the user asks to match an existing site's
  design exactly. Every value is measured and kept; nothing is guessed.
---

# Setting up a Trix style guide

The style guide is the first deliverable of every Trix project and the
foundation everything else is checked against. It is finished when:

- `src/styles/tokens.css` and `src/styles/themes.css` hold the project's
  values under **Trix names**.
- `npm run tokens` has regenerated the classes, prop types, Figma files and
  docs from them.
- `/style-guide` renders the system, brand assets included.
- `node scripts/measure/verify.ts` reports **every check identical** against
  the source.
- Every decision is written in `PROJECT.md` → **Design system**.

## The rules that outrank the rest

1. **Measure, never translate by name.** A source class or variable called
   `margin-bottom-2`, `space-8` or `text-large` says nothing about its value
   in Trix. Values come from a real browser's computed styles; names come from
   Trix. On the first site this skill was written against, renaming by name
   would have broken 4 spacing classes and 1 type style, and kept 2 classes
   that had no CSS at all.
2. **Trix names, source values.** Never carry a source naming convention into
   the code (`--_spacing---space--16px`, `u-`, `cc-`, `heading-style-h2`).
   `PROJECT.md` is the only place the two meet.
3. **Ask, don't guess.** Anything ambiguous — two paddings 4px apart, an
   eleventh heading size, a translucent color — goes to the owner as one
   list, with the evidence. Write nothing that is still in question.
4. **Keep the quirks, write them down.** If the source does something odd but
   visible (a style that reads another style's letter spacing, a spacer that
   scales to a different viewport), reproduce it and record why. "Identical"
   means identical.
5. **Suggest, never impose.** The source's values arrive as they are: colours,
   spacing, type, radius, breakpoints, fonts, logo, icons. Where Trix would do
   better (a contrast pair below AA, a leading trim, one spacing value instead
   of two), put it to the owner as a suggestion: what Trix recommends, one line
   why, and what "no" keeps. Change it only on a yes, and write the answer, who
   gave it and the date in `PROJECT.md` → Decisions. With nobody to ask, the
   source stays as it was and the suggestion goes under Still open.
   `TRIX.md` → The owner's choices is the rule.

## Tools

All in `scripts/measure/`, all run against a real browser (system Chrome via
`playwright-core`), all write to `.trix/` (git-ignored).

| Script                                          | Does                                                                                                          | Output                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `inventory.ts --url <site>` or `--dir <export>` | Platform, CSS framework, every page, content to preserve                                                      | `inventory.json`                                      |
| `design.ts --url <site> --sample 8`             | Every visible element at 320–1920px: type, spacing, spacers, radius, colors, media queries, `:root` variables | `design.json`, `design.md`                            |
| `propose.ts`                                    | Fluid range, type slots, spacing scale, palette ramps, breakpoints → a full `tokens.css`                      | `tokens.proposed.css`, `proposal.md`, `proposal.json` |
| `variables.ts --source <site> --local <trix>`   | Each source CSS variable → the Trix token with the same value at 4 widths                                     | `variable-map.md`, `rename-variables.sed`             |
| `classes.ts --source <site> --local <trix>`     | Each source class → the Trix class with the same computed effect                                              | `class-map.md`                                        |
| `verify.ts --local <trix>/style-guide`          | Rebuilt text styles and spacing vs the source, at every width                                                 | `verify.md`, exit 1 on any difference                 |

## Steps

### 0. Read and start the record

Read `PROJECT.md`. Fill **Sources** as each one arrives — the live URL, export
path, Figma link, who owns decisions. Unless this file records it, a file on
someone's desktop has no trace in the repository.

Start the Trix dev server: `npx astro dev --background`.

### 1. Identify the source

```bash
node scripts/measure/inventory.ts --url https://example.com
```

The platform and framework lines decide where the authoritative values live:

| Source                                                            | Structure and names come from                                                                                                              | Values are checked by                |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| Webflow with Variables (Client-First v2, utility systems, custom) | Variables panel via the Webflow MCP (`data_variable_tool`: collections, modes)                                                             | `design.ts` + `variables.ts`         |
| Webflow without Variables                                         | `design.ts` measurements                                                                                                                   | `classes.ts` against utility classes |
| Framer                                                            | `--token-*` / `--framer-*` custom properties in `design.json → variables`, and the Framer project if available                             | `design.ts`                          |
| WordPress block theme                                             | `theme.json` (`/wp-content/themes/<theme>/theme.json`): `settings.color.palette`, `typography.fontSizes`, `spacing.spacingSizes`, `custom` | `design.ts`                          |
| WordPress page builder (Elementor, Divi, Bricks)                  | Builder global colors and fonts (Site Settings), then `design.ts`                                                                          | `design.ts`                          |
| Anything else, or no style guide at all                           | `design.ts` measurements alone                                                                                                             | `verify.ts`                          |
| A Figma file                                                      | `/trix-import-figma` instead                                                                                                               | that skill's report                  |

When a source has named variables, they give **structure** (which colors are
the palette, which modes exist, which sizes are a scale) and intended values.
Measurements give **truth** (what the site actually renders). Where the two
disagree, the rendered value wins unless the owner says otherwise — and the
disagreement goes in the report.

### 2. Measure

```bash
node scripts/measure/design.ts --url https://example.com --sample 8
```

Sample enough pages to see every template: the homepage, a long content page,
a listing, a detail page, a form page. Add `--pages /a,/b` for specific ones.
Read `.trix/design.md` — it is the site's design system as rendered, whether
or not anyone ever wrote one down.

### 3. Propose

```bash
node scripts/measure/propose.ts
```

Read `.trix/proposal.md` top to bottom. It contains:

- **Fluid range** — where values start and stop scaling (Webflow sites often
  stop at 1280, not Trix's 1440). Keep the source's range: every fluid token
  depends on it.
- **Text styles** — measured clusters assigned to Trix slots
  (`display`, `h1`–`h6`, `text-xlarge` … `text-xsmall`, `eyebrow`) by role
  and size, each with its evidence. Assignment by size is a proposal; the
  level a style belongs to is the owner's call.
- **Spacing** — measured min/max pairs, spacer heights included, as one
  numbered scale `--space-1…N`. Series that change at breakpoints instead of
  scaling are listed separately: they belong to a component's media query.
- **Layout grid** — the site margin and gutter (measured at every width:
  the content edge most text sits on, the space between columns side by
  side), the maximum content width, and how many of the site's unequal
  layouts land on 12 columns. Equal-column lists are listed separately: they
  become `<Grid>`, whatever their count.
- **Section space, radius, palette ramps, theme starting point, breakpoints.**
- **Ask before writing** — the list for step 4.

### 4. Ask, all at once

Put every open question to the owner in one message, each with its evidence
and the option to consolidate. Where an answer would move a source value, give
Trix's recommendation and what "no" keeps; no, or no answer, keeps the
source's value. Typical ones:

- Heading level for each measured size; whether an extra size keeps a style
  of its own (what "no" keeps) or folds into an existing one (a visible
  change).
- Spacing naming — Trix's default is one numbered scale; a source with a
  t-shirt scale may keep a few named section sizes.
- Palette ramp names (`brand`, `neutral`, `accent-1`…) and which hue is the
  brand.
- Themes: which section looks exist (light, dark, a brand color, a tint) —
  each becomes a `.theme-*` class.
- Translucent colors: almost always an existing swatch mixed with
  transparent, never a new swatch.
- Breakpoints beyond three: each is kept (step 5) unless the owner says to
  move it onto one of Trix's three, a visible change.
- Layouts off the 12-column grid: snap to the nearest span (a visible change)
  or keep the width in that component, as "no" does.
- Text pairs below AA: kept and marked (step 5), with the nearest passing
  shade offered.
- Colour mode, when the source has one look: keep it, or follow the visitor's
  system as Trix recommends (step 5).
- Leading trim, when the source has none: keep it off, or trim as Trix
  recommends (step 5).
- Brand assets Trix would change: a many-coloured logo made one colour, a
  share image or icon size the source lacks (step 6).

Write each answer into `PROJECT.md` **the moment it is given**.

### 5. Write the tokens

Start from `.trix/tokens.proposed.css`; edit `src/styles/tokens.css` group by
group. The file's comment headings are the groups; keep them.

- **Fonts** — local WOFF2 only, through Astro's fonts API in
  `astro.config.mjs`: the families, files and axes the source serves (check
  `opsz` and `wght` — the same family at a different optical size renders at
  a different width). A variable file in place of the source's static ones,
  or another family, is a suggestion. Split by `unicode-range`; preload only
  the latin normal file (`BaseHead`). Set `fallbacks` so Astro generates a
  metric-matched fallback. Set `--primary-family` (and `--secondary-family`
  for a second family).
- **Text styles** — one group per style, all twelve properties, each value as
  measured. A source with no heading margins (most Webflow builds) gets `0rem`
  margin tokens. A source without leading trim gets
  `--primary-trim-top/bottom: 0.5lh` (trim off), and `scripts/fonts.ts` runs
  without `--write`, which would turn it on. A source that already trims keeps
  its own trim values. Trimming a source that never trimmed, which Trix
  recommends so text boxes sit on cap height and baseline, moves every gap on
  the page: a suggestion, measured only on a yes with
  `node scripts/fonts.ts --url <dev>/style-guide --write`.
- **Spacing** — the numbered scale in size order, each measured value a step
  of its own; two values become one only on a yes (step 4). A value the scale
  leaves out (one used once, say) stays in its component: a fixed one as px
  with `/* kept from the source — why */` on its line, a fluid one as a token
  of its own. If the scale's length or values differ from Trix's default, the
  framework components' `var(--space-N)` references must be remapped **by
  value** to the nearest new step, and the map recorded in `PROJECT.md` — the
  values written on `/style-guide` and `/components` with them. A component default you change (`Section`'s gap or
  padding) gets its old value written in wherever a page relied on it.
- **Colors** — palette ramps, then each theme in `themes.css` with the full
  set of semantic tokens, every colour as the source renders it.
  `npm run check` fails any text role below WCAG AA in any theme. A source
  pair below AA is kept: end that line in that theme with
  `/* contrast: accepted — kept from the source, <ratio>:1 */`, so the check
  reports it instead of failing, and offer the owner the nearest shade that
  passes, with its ratio. Change it only on a yes; record the answer in
  `PROJECT.md` → Decisions, or the question under Still open. Alpha variants
  are `color-mix(in lab, … N%, transparent)` of a swatch or `currentcolor`.
- **Colour mode** — `COLOR_MODE` in `src/consts.ts` takes the source's:
  `light` or `dark` for a site with one look, `auto` only where the source
  already follows the visitor's system. Trix recommends `auto`, but on a
  one-look source it needs a dark theme nobody designed: suggest it, and build
  that theme only on a yes. The answer goes in `PROJECT.md` → Choices.
- **Layout grid** — `--site-margin`, `--site-gutter` and `--max-width-main`
  from the proposal's _Layout grid_. Check with the overlay: Shift+G on the
  rebuilt `/style-guide` and on the source side by side, at 375, 768 and 1440. Layouts that do not sit on 12 columns are a step 4 question.
- **Breakpoints** — the source's breakpoints as `--breakpoint-*` tokens, and
  the same literal values in every component media query (`npm run check`
  enforces it). A fourth is kept too: as one more `--breakpoint-*` token,
  which the check then accepts, or, where one component alone uses it, with
  `/* kept from the source — why */` on each of its media queries. Moving it
  onto one of the three is the owner's call (step 4).
- **Components** — button, field and card tokens from the source's measured
  component styles.

Then `npm run tokens` (automatic while `astro dev` runs) and
`npm run check`.

### 6. Brand assets

Each one is the source's own, unaltered. Trix's files are placeholders, which
the SEO audit flags until they are replaced.

- `src/assets/logo/logo.svg` — the wordmark as the source draws it, its
  colours included, taken from the source's inline SVG where possible (fix
  `viewbox` → `viewBox` when copying from HTML). A logo the source shows in
  the text colour takes `currentColor` as it is. Making a logo of other
  colours one colour, so a single file follows every theme, is Trix's
  suggestion, made only on a yes.
- `src/assets/logo/logo-icon.svg` — the mark, the same way.
- `public/favicon.svg`, `public/favicon.ico` (32px), `public/apple-touch-icon.png`
  (180px PNG — iOS ignores SVG touch icons): the source's files. A slot the
  source leaves empty is filled from its own icon where that needs no
  redrawing (a 180px PNG from a larger one); otherwise remove Trix's file and
  its `<link>` in `BaseHead`, and list the gap for the owner.
- `public/og-image.jpg` — the source's `og:image`, its size and format kept
  (another format keeps its extension, and `BaseHead`'s `image` default
  points at it). With none in the source, Trix's placeholder stays, the SEO
  audit flags it, and a share image is the owner's to supply or approve.
- Icons: the source's own, as it draws them. Each glyph of an icon font, or
  each SVG, becomes a file in `src/assets/icons/`, used as `<Icon src>`;
  `<Icon name>` only where the source's icons are Phosphor already and
  `PHOSPHOR_ICONS` is on. Swapping another set for Phosphor is a suggestion.

### 7. Verify

```bash
node scripts/measure/verify.ts --local http://localhost:4321/style-guide
node scripts/measure/variables.ts --source https://example.com/ --local http://localhost:4321/style-guide
```

`verify.ts` must report every check identical. `variables.ts` should map every
source variable that is still used; the ones it cannot map are either dead in
the source or a token still missing. Then open `/style-guide` at desktop and
mobile and look at it next to the source.

Last, both base pages, `/style-guide` and `/components`, at 375 and 1440:
evenly spaced, no heading, paragraph, button or demo touching another. A
`0rem` margin token or a changed default shows up here first.
`TRIX.md` → The style guide and components pages has what to fix.

### 8. Record and report

Fill **Design system** in `PROJECT.md`: fluid range, the type slot map
(source style → Trix slot), the spacing scale with the source's names beside
it, palette and theme map, breakpoints, fonts, quirks kept (every value kept
with a mark among them), component remaps.

Report to the owner:

- **Verified** — the verify and variable-map results, as numbers.
- **Decisions** — every answer from step 4.
- **Quirks kept** — what is odd in the source and reproduced on purpose.
- **Suggestions** — each change Trix recommends, with the owner's answer, or
  open.
- **Not ported yet** — component-level values that land with their components.
- **Still open** — anything unanswered.

## A source with no style guide

The same steps, with two differences. `propose.ts` builds the whole system
from measurement, so the ask list in step 4 is longer and more of it is
consolidation: a messy site has 30 spacing values that are really 12, and six
grays that are really four. Consolidate only with the owner's yes, and report
every value that moved and by how much — those are visible changes, and the
owner has to accept them knowingly. Without a yes, every one of them stays.

## Using this without skill loading

Everything is Markdown and Node: `node scripts/measure/<script>.ts`. An agent
that loads skills, such as Claude Code or Codex, adds two things: it notices
when a task fits, and it answers to `/trix-style-guide` (`$trix-style-guide` in
Codex).
