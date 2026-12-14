---
name: trix-import-figma
description: >-
  Carry a Figma design into Trix: fit an existing site's tokens to it, set a
  new project's text styles and palette from it, and build its pages, with
  every off-scale value kept as drawn (snapped only within drawing drift or on
  a yes) and asked about or logged. Use when a Figma link, frame or variables
  export arrives with a request to build pages or fill in tokens, or when a
  design's spacing, type or colour disagrees with itself or with
  src/styles/tokens.css.
---

# Figma into Trix

## Which job is this?

| The work                                         | Converter run                | What happens to each value                                                            |
| ------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------- |
| changing a site already running on Trix          | `--json design.json`         | meets the nearest token: snaps within tolerance, else a question and a draft addition |
| a brand-new project whose design sets the system | `--json design.json --fresh` | type rows and colours set the system; other rows as in a change                       |

Under `--fresh` a type row replaces whichever Trix text style shares its name,
whatever its size. Opaque colours become the new palette, printed ramp by
ramp; dimmed colours are matched against that palette, and a dimmed hex
missing from it is proposed as a token holding a `color-mix` of the raw hex.

- **Built on Trix's own variables?** Take the fast path below.
- **No mobile frame?** Each `-min`, stacking decision and phone height becomes
  a guess: warn the owner before building, and open the report with it.
- **Nobody to answer questions?** Read _Working unattended_ first.

## The fast path: files built on the Trix setup

Files set up by `docs/design/figma-setup.md` carry five collections:
Primitives, Responsive (Mobile and Desktop modes), Text Styles, Components,
and Theme with its Light, Dark and Brand modes, and paths like `space/4` or
`color/neutral/200`, as `get_variable_defs` against the top frame or a glance
at the export shows. No conversion is needed: in Responsive, Desktop gives a
token's `-max` and Mobile its `-min`; any other variable maps onto the token
at the same path. Write the values into `themes.css` and `tokens.css`, run
`npm run tokens`, and the regenerated `design/tokens/*.json` should match the
designer's export exactly. Then build. Everything below is for other files,
often with no shared or global variables at all.

## Getting the values in

| Source                                         | Route                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Figma's MCP server                             | `get_variable_defs` first, since it shows how far a system already exists; `get_design_context` on the main frame next; `get_screenshot` last, for the picture to aim at |
| only an exported set of variables              | the export reader turns it into a draft inventory                                                                                                                        |
| a page in the browser, a written spec or a PDF | capture frames at 100% zoom so a screen pixel equals a design pixel, then type the inventory yourself from Dev Mode, its variables table and its inspect panel           |

Take numbers and copy only from the design context, never from the
screenshot; where a section's context is sparse, request its child nodes.
Exports never include text styles, on any route: read each style's leading,
tracking, weight, family and case from the style-guide page's type specimens.

### The export reader

In Local variables the designer right-clicks a collection and picks **Export
modes**, and Figma returns a zip with a `.tokens.json` file per mode. Unzip it
into a folder of its own and write the output elsewhere, or the still-empty
`design.json` is read as a mode and the run crashes.

```bash
node .agents/skills/trix-import-figma/convert.mjs --from-figma ~/Downloads/variables > design.json
```

It takes one path: a folder, whose top-level `*.json` files are read and whose
subfolders are not, or a lone file. The mode is what follows the last dot of
the filename once `.tokens.json` is stripped; a mode with `desktop` in its name
pairs with one containing `mobile` or `phone`. Aliases in braces resolve,
preferring the same mode, through at most ten links. Colours go to `color`;
any path mentioning `weight` to `weight`, once per distinct value; font-size
paths to `type`; a name with a word beginning `radius`, `radii`, `corner` or
`round` to `radius`, any Mobile value silently lost; a path mentioning
`space`, `spacing`, `gap`, `padding`, `margin`, `gutter` or `inset` to
`space`. The reader never looks at `tokens.css`, so give the draft `"token"`
names and type rows their specimen details before converting. JSON goes to
stdout; what needs a person goes to stderr:

| Prefix      | Needs a person because                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `THEMED`    | the colour differs from mode to mode, so it is a role, which you add by hand to `themes.css`      |
| `FONT`      | families belong to `/trix-design-system` (its guide: `trix-design-system/references/fonts.md`)    |
| `UNSORTED`  | line heights and tracking, borders, and anything that isn't a length, shadows for one             |
| `NO MOBILE` | the Mobile side was `0`, blank or absent, so no `mobilePx` is written and the min must be derived |

### The inventory

However it was made, the converter reads one JSON file, by convention
`design.json`, listing each distinct value once: forty buttons with 14px
padding make a single row. It holds colours with their opacity, spacing, and
type sizes with their leading, and can take letter spacing, radii and weights
too. Note every frame's layout grid as well: gutter to `--site-gutter-max`
(desktop) and `--site-gutter-min` (mobile), margin to `--site-margin-max` and
`--site-margin-min`. Only the six keys below may sit at the top level; an
unknown key stops the run with exit 1 and a message listing the offenders
beside the permitted keys, as does a file whose lists are all empty or missing.

| Key      | Each entry                                                                                                                                                                                                                                                                                                                                   |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `space`  | `name` and `px`, plus `mobilePx` when the mobile frame has a value (omit it, or put `0`, when it hasn't)                                                                                                                                                                                                                                     |
| `type`   | `name`, `sizePx`, and as available `token`, `mobilePx`, `lineHeightPx` or `lineHeightPct`, `letterPx` or `letterPct`, `weight` (number or name), `family` (a role such as `primary`, `secondary` or `mono`) and `uppercase`. A change reads just `name`, `token`, `sizePx`, `mobilePx` and `lineHeightPx`; the others matter under `--fresh` |
| `color`  | `name` and `hex`; optionally `alpha` (0 to 1); for contrast `on` (the hex behind it), optionally with `sizePx` (16 if absent) and `bold`                                                                                                                                                                                                     |
| `letter` | `name`, with either `px` and `sizePx`, or `pct`                                                                                                                                                                                                                                                                                              |
| `radius` | `name` and `px`                                                                                                                                                                                                                                                                                                                              |
| `weight` | `name` and `value`, which may be a number, a number in a string, or a name: 100 thin; 200 extralight or ultralight; 300 light; 400 regular, normal or book; 500 medium; 600 semibold or demibold; 700 bold; 800 extrabold; 900 black or heavy                                                                                                |

Add `"token": "<name>"` wherever you know the Trix target; it beats the
derived name. Otherwise the converter takes the label's final `/` segment,
drops anything in brackets, kebab-cases the rest and prefixes `space-`,
`letter-spacing-` or `radius-` by kind unless the name already begins so; type
and colour names get none. `Radius/Card (main)` thus becomes `--radius-card`.
Fields inside an entry go unchecked: write `"mobilepx": 24` and its mobile
value is lost, so look the names over. The lists are always worked in one
order: space, type, the `--fresh` palette, colour, letter, radius, weight.

## Mobile values and the undrawn min

The Desktop frame or mode sets a fluid token's `-max` (at `--viewport-max`,
1440), the Mobile one its `-min` (at `--viewport-min`, 320), which goes in as
the row's `mobilePx`. If the Mobile frame isn't 320 wide, give its width in the
report beside the mins read from it. A pull quote drawn at 40px wide and 26px
on a phone becomes `--pull-quote-min: 26;` with `--pull-quote-max: 40;`, two
bare numbers, the `clamp()` left to `npm run tokens`. A mobile side reading
`0`, blank or missing means never drawn, not zero, and Mobile modes are often
left empty. The converter then derives the min openly from a reference token's
ratio: under `--fresh`, for a text style, the fluid token of the same name,
otherwise the same-kind token (spacing or text style) with the closest `-max`;
with none, the min equals the max. The min is
round(max × reference min ÷ reference max), listed under `GUESSED` as
`--<token>-min: <min> — no mobile value; <ratio> × <max>, the ratio of --<ref>`,
and the table notes keep measured and derived mins apart. With someone to ask,
the guess joins the question batch; without, it is written and logged under
Still open in `PROJECT.md`. The same rule governs `/trix-design-system`, which
cites this section.

## Units and opacity

Every length, leading, tracking and opacity value takes one of these
conversions.

| From Figma                              | To Trix                                                                     | Working                                          |
| --------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------ |
| px length                               | `rem`                                                                       | px ÷ 16, 4 decimals                              |
| px line height                          | unitless                                                                    | leading ÷ type size, 3 decimals                  |
| % line height (`lineHeightPct`)         | unitless                                                                    | % ÷ 100, `--fresh` only                          |
| px letter spacing                       | `em`                                                                        | px ÷ font size, 4 decimals                       |
| % letter spacing                        | `em`                                                                        | % ÷ 100                                          |
| opaque hex                              | `var(--<swatch>)` if it matches one exactly, otherwise the hex in lowercase | exact = RGB distance 0                           |
| translucent hex                         | `color-mix(in lab, <base> <pct>%, transparent)`                             | base chosen as above; pct = alpha × 100, rounded |
| translucent hex equal to a theme's text | `color-mix(in lab, currentcolor <pct>%, transparent)`                       | explained below                                  |
| desktop and mobile size                 | `--x-min: <n>;` and `--x-max: <n>;` in plain px                             | no `clamp()` written by hand                     |

**Opacity.** For `#006A37` at 60%, seen as `#66a687` over white, the converter
prints `color-mix(in lab, var(--brand-700) 60%, transparent)` instead.

**Dimmed text tracks the theme.** When the hex is exactly the swatch a theme
block gives `--text` (today `--black` in light and `--white` in dark; brand
sets `var(--brand-text)`, not a hex, so it never matches) and sits below 100%,
the base is `currentcolor`: it follows the active theme. In report and lookup
alike, `#000000` at
55% gives `color-mix(in lab, currentcolor 55%, transparent)`, as does `#FFFFFF`.

**How close counts.** Within 2px for lengths, type sizes and radii, 0.05 for
line heights and 0.005em for letter spacing, a value is drawing drift and
snaps; weights and colours snap only on an exact match; anything further is a
person's call, and stays as drawn until that person says yes. Snapping past
the tolerance changes the design, so it never happens on its own. A length's
nearest token is the one whose `-max` is closest, ties going to `space-*`,
then `section-space-*`, then the rest, then file order; a colour's is the
smallest straight-line RGB distance. Declare every guess. Add a token only
when none is within tolerance.

## Running the converter, and what it asks

```bash
node .agents/skills/trix-import-figma/convert.mjs --json design.json
node .agents/skills/trix-import-figma/convert.mjs --json design.json --fresh
```

Each run reads the current token files, prints, and edits neither
`tokens.css` nor `themes.css`. Wrong arguments print to stderr and exit 1; a
clean run exits 0. `--css <path>` compares against another `tokens.css` and
the `themes.css` beside it. The version check meets you in the first line,
`trix-import-figma 1.2.0  ·  Trix <trix.version>`:

| Number           | Lives in                                                            | Role                                                          |
| ---------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- |
| the Trix release | `trix.version` in `package.json` only, never copied; `1.2.4` today  | second half of the first line; `Trix unknown` when unreadable |
| `TESTED_AGAINST` | `convert.mjs`, `"1.2.4"`, set by hand, not read from `package.json` | the last release the converter was checked on                 |
| `SKILL_VERSION`  | `convert.mjs`, `"1.2.0"`                                            | goes up whenever the conversions or this procedure change     |

A running release whose major or minor differs from `TESTED_AGAINST` adds an
indented line,
`note: Trix 1.2.4 is the last release this converter was checked on; …`: look
over `tokens.css`, then use the report. It never blocks or changes the exit
code; a patch-only difference or an unreadable version adds none. The skill's
number and the Trix release are unrelated and move independently.

### Reading the report

A four-column table comes first, headed `NAME`, `DESIGN`, `TRIX` and `NOTE`
at present. Most notes open with a status word, such as `exact`; `snapped`,
with the drift; `NEW`; `NEW — GUESSED`; `palette`, a `--fresh` swatch; or
`UNKNOWN`, an unreadable weight. Any section with content follows:

| Section               | Contents                                                                   |
| --------------------- | -------------------------------------------------------------------------- |
| `CONTRAST`            | a WCAG 2.1 ratio for each `color` entry with `on`                          |
| `GUESSED`             | every derived min; the header points to `PROJECT.md → Still open`          |
| `ASK BEFORE WRITING:` | the questions, each printed once                                           |
| `TO PLACE BY HAND`    | suggested additions; its header: `npm run tokens`, `src/styles/tokens.css` |
| `TEXT STYLES`         | `--fresh` only: one block per style                                        |
| `PALETTE`             | `--fresh` only: the design's opaque colours, replacing `Color — palette`   |

`CONTRAST` lays a translucent foreground over `on` first and prints the ratio
to 2 decimals as `<ratio>:1`. The floor is 4.5:1, or 3:1 from `sizePx` 24, or
from 18.66 with `"bold": true`; a pair under it is marked `FAILS` and reported
only. The header names `npm run check`, which does hold the theme role pairs
in `themes.css` to the floor, and `/* contrast: accepted — why */`, the
comment a designer-approved pair keeps on its token's line
(`scripts/conventions.ts` looks for `contrast: accepted`).

`TO PLACE BY HAND` lines read `  --<name>: <value>;`, or the pair
`  --<name>-min: <n>;` and `  --<name>-max: <n>;`.

`TEXT STYLES` opens each block with `  /* Text style — <name> */`, plus
`   NEW` for a style Trix lacks, and holds only what its row supplied, in the
order `-min`, `-max`, `-font-family`, `-font-weight`, `-line-height`,
`-letter-spacing`, `-text-transform`; an existing style keeps the rest, and a
`NEW` one takes trim, margins and wrap from its neighbour. Untouched Trix styles
come last: give each a row via `token`, or delete it if nothing uses it.

`PALETTE` sorts colours into ramps by name without a trailing `-<digits>`, in
step order, a blank line between.

### One value at a time

| Lookup                              | Example                | Prints                                                                                      |
| ----------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| `--px <n>`                          | `--px 38`              | `38px = 2.375rem`; nearest space token `--space-6 (32→40)`, 2px off, snap                   |
| `--lh <leading>/<size>`             | `--lh 34/26`           | `34px / 26px = 1.308`; `--line-height-large`, 0.008 off, snap                               |
| `--ls <px>/<size>` or `--ls <pct>%` | `--ls 4%`              | `4% = 0.04em`; `--letter-spacing-wide`, 0.0100 off, more than 0.005                         |
| `--color "<hex>[@<pct>]"`           | `--color "#525252@40"` | `color-mix(in lab, var(--neutral-600) 40%, transparent)`; the swatch, its hex, RGB distance |

Every lookup reads the current tokens and closes with a verdict: snap to the
nearest token, or more than the tolerance away from all of them.

### Parts that move

Save the page frame's `get_metadata` XML as `.trix/figma-meta.xml`, page frame
first (it is the origin; text before the XML is ignored), and run the finder:

```bash
node .agents/skills/trix-import-figma/patterns.mjs --xml .trix/figma-meta.xml
```

Ask `get_motion_context` about the same frame as well: each node it returns is
animated, one finding apiece. `patterns.mjs` sees structure alone (names,
sizes, positions, hidden flags), so a finding justifies a question and never
settles anything; nothing is decided before the batch comes back. Each finding
has a kind, likely component, evidence, question, options and a suggestion;
they come top to bottom, no node twice. Plain output opens
`trix-import-figma patterns · <page> · <n> to ask about`, with an `Ask:` and
an `Options:` line per finding, one option marked `(suggested)`; `--json`
gives `{id, name, where, kind, component, evidence, question, options, suggested}`
objects in an array.

| Kind          | Structural evidence                                                                                                                                                                                                                                                  | Becomes                                                                                                           | Suggested                               |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `compare`     | a vertical rule at most 3px thick and 150px or more long, its centre within the middle 70% of the page, carrying a square handle 24 to 96px wide centred on it                                                                                                       | `Interactive/Compare`                                                                                             | Before/after compare                    |
| `marquee`     | at least five items in a horizontal row, 60% or more of them pictures (judged by node type, or by names like logo, image, brand, client, partner), spanning half the page or more; a row that spills past its container or repeats its first half is a stronger case | `Interactive/Marquee`                                                                                             | Marquee, only when it spills or repeats |
| `slider`      | two or more blocks of near-equal size, each at least 120×80, side by side and spilling past the edge of their own container; a pair of identical square buttons 24 to 64px close by reads as arrows                                                                  | `Interactive/Slider`                                                                                              | Slider                                  |
| `accordion`   | three or more children, none taller than 160px, lined up on one x with one width, each finishing in a square icon 12 to 32px                                                                                                                                         | `Interactive/Accordion`                                                                                           | Accordion                               |
| `pagination`  | a run of three or more round marks 4 to 16px across, level with each other at regular intervals of 40px or less                                                                                                                                                      | either a slider (`Interactive/Slider`) or tabs (`Interactive/Tabs`)                                               | none                                    |
| `state`       | a visible frame with a hidden copy of identical tag, size and position beneath it                                                                                                                                                                                    | a hover or active state, a tab or toggle panel, or nothing                                                        | none                                    |
| a named layer | a frame or group whose name isn't generic and contains a word such as slider, swiper, accordion, tab, dialog, mega menu, player, marquee or sticky (a sample; the script knows more)                                                                                 | the matching component: Marquee, Slider, Compare, Tabs, Accordion, Modal, Dropdown or Video; nothing for `sticky` | `Yes — <kind>`                          |

Two look-alikes are skipped on purpose, and the test checks both: a picture
row kept within its frame isn't a slider, and rules near the page's left and
right edges aren't a compare. Some movement leaves no trace in the structure
(a number counting up, a header shrinking once scrolling starts, a card
tilting toward the cursor), hence the question that closes every batch.

### What it asks, and how to ask

| The converter asks when                                                                                                                                                                                                        | Mode                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| a spacing value lies over 2px from all spacing tokens, or none exist: give it its own token, or fold it into the closest?                                                                                                      | both                           |
| a spacing or type row that matched draws `mobilePx` over 2px away from that token's `-min`: alter the min?                                                                                                                     | spacing both; type change only |
| a type size lies over 2px from every text style: add a style, or fold it into one?                                                                                                                                             | change                         |
| a line height lies over 0.05 from each `--line-height-*`                                                                                                                                                                       | both                           |
| a hex matches no swatch exactly: add a colour, or take the closest?                                                                                                                                                            | both                           |
| a `letter` row lies over 0.005em from each `--letter-spacing-*`                                                                                                                                                                | both                           |
| a radius lies over 2px from each `--radius-*`                                                                                                                                                                                  | both                           |
| a weight value is unreadable                                                                                                                                                                                                   | both                           |
| a weight number matches no `--primary-*` token exactly; the question lists the weights on offer                                                                                                                                | both                           |
| a type row's weight is unreadable, so its style is written without a weight line                                                                                                                                               | `--fresh`                      |
| a style needs a family role `--<role>-family` that `tokens.css` lacks; it belongs in `Typography — families`                                                                                                                   | `--fresh`                      |
| a palette name has a sibling made of that name, a hyphen and more, as `--sand` has `--sand-light`; Figma can't keep a variable and a group under one name, so one is renamed; the question opens `--sand sits beside --sand-…` | `--fresh`                      |
| a proposed name already exists with another value: its line is kept out of `TO PLACE BY HAND`, and the question quotes both values                                                                                             | both                           |

Contrast is reported only. A `letter` row asks in both modes, but under
`--fresh` a type row's own tracking prints as raw `em` with no question. A
weight row, in either mode, yields questions and never an addition.

Each round, ask everything in one batch:

- every `GUESSED` item and every `ASK BEFORE WRITING` item, each with folding
  into an existing token as an option; no, or no answer, keeps the value as
  drawn;
- a question for each motion finding, pinned down by its section and the text
  it contains, offering the script's choices with its pick listed first;
- and closing every batch, findings or none: is there movement or interaction
  the file has no way to show?

Claude Code asks through `AskUserQuestion`, at most four questions per call;
other tools get a numbered list. Then stop and wait: an unanswered item gets
no token, and an unanswered part isn't built static meanwhile. Ask before
acting, too, about:

- no phone layout (say so before building);
- no layout grid, or a desktop grid not of 12 columns (don't invent one);
- faint body text under its contrast floor: kept with
  `/* contrast: accepted — why */` until a yes, the nearest shade that passes
  offered with its ratio;
- a value between two scale steps (renumbering);
- 22px in one card and 24px in the next: one value to merge, or two to keep?
- a design that contradicts itself: ask its owner; no new token or class
  settles it;
- any mismatch the page check measures.

## Where each token goes

Each `TO PLACE BY HAND` line goes under its group's heading comment in the
`:root` of `tokens.css`, and the headings stay:

| Value          | Goes in                                                                                                                                                                                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| type size      | a group of its own headed `Text style — <name>`, in size order: its own `-min` and `-max`, and the other ten copied from the style next to it (`-font-family`, `-font-weight`, `-line-height`, `-letter-spacing`, `-text-transform`, `-text-wrap`, `-margin-top`, `-margin-bottom`, `-trim-top`, `-trim-bottom`) |
| leading        | `Typography — line height`                                                                                                                                                                                                                                                                                       |
| tracking       | `Typography — letter spacing`                                                                                                                                                                                                                                                                                    |
| weight         | `Typography — weights`                                                                                                                                                                                                                                                                                           |
| family role    | `Typography — families`                                                                                                                                                                                                                                                                                          |
| spacing step   | `Spacing — scale`, sorted by size, as a `-min` and a `-max` line                                                                                                                                                                                                                                                 |
| section space  | `Spacing — section`, as a `-min` and a `-max` line                                                                                                                                                                                                                                                               |
| corner radius  | `Radius`                                                                                                                                                                                                                                                                                                         |
| palette swatch | `Color — palette` (the heading currently ends in a bracketed note)                                                                                                                                                                                                                                               |
| themed colour  | one value in each of the light, dark and brand blocks of `themes.css`                                                                                                                                                                                                                                            |

A value between two steps (56px between `--space-7` and `--space-8`) means
renumbering: ask instead of inserting it. Until the answer, it keeps a token
of its own outside the numbered scale, as _Working unattended_ says. Under
`--fresh`, `PALETTE` takes the place of the `Color — palette` group and the
`themes.css` roles are re-aimed at its names. Afterwards run `npm run tokens`,
or save with `astro dev` running, to rebuild the `clamp()` values, utilities,
prop types, the Figma variable files in `design/tokens/` and the docs. Never
hand-edit those outputs: `docs/tokens.md`, `design/tokens/`,
`src/styles/generated/`.

## Working unattended

For when neither designer nor owner can answer, such as an agent on its own.
Make only the decisions below, log each in the place its row names so it can
be undone, and leave the rest open. Never decided alone: a contradiction the
design repeats, licensing, removing a token in use, renumbering a scale,
snapping a value past its tolerance.

| Case                                                                                      | Action                                                                                                                                                                                                                                                                       | Record in                                                           |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| within a token's tolerance (2px, 0.05 line height, 0.005em tracking)                      | snap to it                                                                                                                                                                                                                                                                   | Snapped (report)                                                    |
| spacing more than 2px from every step                                                     | keep it as drawn, in a token of its own under the proposed `--space-…` name; a bare number (`--space-56`) would join the numbered scale and shift every step after it, so name it after the part that uses it instead. Log the nearest step and the distance as a suggestion | Design system and Still open (`PROJECT.md`); New variables (report) |
| radius or type size more than 2px from every token, or a colour no swatch matches exactly | add a token and call it after the design's label                                                                                                                                                                                                                             | Design system (`PROJECT.md`); New variables (report)                |
| a min nobody drew                                                                         | keep the min the converter worked out                                                                                                                                                                                                                                        | Still open (`PROJECT.md`); Guesses (report)                         |
| a state nobody drew (a button's dark-theme twin, hover, focus)                            | copy how `themes.css` handles that state for its siblings                                                                                                                                                                                                                    | Guesses (report)                                                    |
| a theme-role colour failing its contrast floor                                            | keep it, and write `/* contrast: accepted — why */` next to it in `themes.css`; log the nearest shade that passes, with its ratio, as a suggestion                                                                                                                           | Still open (`PROJECT.md`)                                           |
| a table of values that contradicts a real text style                                      | trust the text style, since designers apply styles, not tables                                                                                                                                                                                                               | Design system (`PROJECT.md`)                                        |
| no layout grid in a frame                                                                 | Trix's stock 12-column grid, gutter and margin, with the margin read from where content visibly starts if the frame shows that                                                                                                                                               | Still open (`PROJECT.md`)                                           |
| a motion finding                                                                          | take the script's suggestion, or build it static when it offers none; never build a component on its account                                                                                                                                                                 | Still open (`PROJECT.md`); Behaviour (report)                       |
| a font to choose                                                                          | the [_Unattended_ rules](../trix-design-system/references/fonts.md#unattended) in `/trix-design-system`'s fonts guide                                                                                                                                                        | Design system (`PROJECT.md`)                                        |

## Building the page

Before any markup, make the component inventory (`TRIX.md` → CMS-ready → Take inventory
before building a page): map each frame's elements to the parts below or a
variant of one.

| Design element                          | Trix part                                                                                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| page bands and what they hold           | `Wrapper/Section`, `Wrapper/ContentWrapper`                                                                                                          |
| blocks set on the grid's columns        | `Wrapper/Row` with `Wrapper/Col`, start and end columns giving `span` and `offset`                                                                   |
| the same item repeated at even spacing  | `Wrapper/Grid`                                                                                                                                       |
| a block of content used again and again | `Item/Card`                                                                                                                                          |
| text                                    | `Typography/*`                                                                                                                                       |
| a background drawn under a section      | the `background` slot of `Section` (it outputs `.section_background`) or your own `.section_background`, the rest of the section left in normal flow |

The library comes first. Before adding a class, try the existing variants:
`Button`'s `size`; `ContentWrapper`'s `distribute`, which pins a heading to
the top of a tall column and the text to its bottom; `Section`'s `background`
slot; `Slider` with `controls="top"`, its `header` slot and `markers`. Only a
genuine gap earns a new component, built against `TRIX.md` → Component
acceptance list; justify each in one line under New components (a timeline of
dated steps, say, or a pricing table with a billing-period switch).

Each band is a content block in `src/components/content/`, its copy props whose
defaults are the frame's text, verbatim. The page writes only those, one after
another (`TRIX.md` → CMS-ready).

- Repeated items are one array prop.
- A heading with a muted or accent part gets one prop per part.
- Illustrations and mock-ups are `aria-hidden`, or `role="img"` with a label
  prop.

A state the file never drew, such as a selected tab, an invalid field or a
pressed button, copies the pattern its siblings have in `themes.css` (for
buttons, the `--button-*` set each theme block repeats; `tokens.css` holds
only button sizing) and goes under Guesses. Export each asset as large
as Figma offers it into `src/assets/pages/<page>/images|graphics|logos/` (see
Assets in `TRIX.md`), named after its content, with alt text written as it is
placed. Go section by section: build one, check it, move on. If the first
section stacks or inherits wrongly, every later one repeats the fault, and
`npm run check` won't object. A `theme` put on an inner wrapper instead of on
`Section`, for example, leaves the band's padding in the page colour.

## Checking against the design

```bash
npx astro dev --background
node scripts/measure/sections.ts --url http://localhost:4321/ --widths 1440,375 --expect 880,140,1024,612 --shots
```

`npx astro dev status` gives the address, `http://localhost:4321` unless the
port was taken. Set the page beside the screenshot taken when reading the
design. `sections.ts` measures `body > header`, `body > nav`, each child of
`main` and `body > footer`. `--expect` takes the top-level frame heights from
`get_metadata`, in order, checked at the first width only within 16px
(`--tolerance` changes it); horizontal overflow is reported at every width.
`--shots` writes `.trix/sections/<width>-<n>.png`, the table goes to
`.trix/sections.md`, and any failure exits 1. Compare each shot with the
design's shot of that section. Put each mismatch to the designer and list it
under `PROJECT.md` → Still open; keep the tokens as placed. Once the drawn width
matches, check 375px. `npm run check` and `npm run build` must pass; neither
catches a section stacked or inherited wrongly.

Before calling a section done, run `npm run check` and `npm run seo`, and make
each line hold (`TRIX.md` → CMS-ready has the detail):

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

## The report

| List           | Contains                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Snapped        | the `snapped` notes, each with its drift, and each value folded into a token on a yes                                    |
| New variables  | the `TO PLACE BY HAND` lines you placed, each with its value and the frame that used it                                  |
| New components | each component with its one-line reason                                                                                  |
| Guesses        | the `GUESSED` mins and the inferred states                                                                               |
| Behaviour      | the `patterns.mjs` and `get_motion_context` findings, what was built, and whether a person or the unattended rules chose |
| Contrast       | the `CONTRAST` rows marked `FAILS`, with their ratios                                                                    |
| Still open     | what `PROJECT.md` → Still open gained                                                                                    |

List all seven, with "none" under an empty one, and say what the file lacked,
such as a phone frame or a layout grid. Still open also lists any CMS-ready
warning left, with why. A Guesses entry names the state, says
it wasn't drawn, and gives the value chosen and the pattern it follows:
"Secondary button, hover, dark theme: not drawn. Background `var(--text)`,
text `var(--background)`, matching the primary button's hover in that block."

## Using this without skill loading

An agent tool, Claude Code, Codex or another, adds only the loading and the
call: `/trix-import-figma` in Claude Code; `$trix-import-figma`, or naming the
skill, in Codex. Each decides to load it from `name` and `description`, hence
the concrete triggers. Claude Code reaches the folder through
`.claude/skills/trix-import-figma`, a relative link to
`../../.agents/skills/trix-import-figma`. Without skill loading, an agent
reads `.agents/skills/trix-import-figma/SKILL.md` as plain Markdown, and
`node .agents/skills/trix-import-figma/convert.mjs` needs only Node's built-in
modules. After editing either script, `npm run test:import-figma`
(`node tests/import-figma.ts`, also run in CI) calls both from
`.agents/skills/trix-import-figma/` and should end with `Figma import OK.`
