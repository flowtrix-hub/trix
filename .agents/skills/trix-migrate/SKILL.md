---
name: trix-migrate
description: >-
  Carry a whole website over to Trix on Astro from wherever it runs today,
  be it Webflow, Framer, WordPress, Wix, Squarespace or any other platform, so
  that it looks the same as the live site, brings its CMS content, forms,
  redirects, SEO metadata and animations along, and keeps nothing of the old
  platform. Use it when a live URL or code export arrives for the move; when a
  site is to be moved, ported or migrated; when it needs rebuilding or
  converting, or its owner wants to escape the platform; or for the question
  of how pages, forms or CMS items reach Astro.
---

# Moving a site onto Trix

A migration is done when two things are true. Put the old site and the new one
side by side, and nobody can say which is which. Look inside the new one, and
nothing of the old platform is there: no class, variable name, data attribute,
script or file from its CDN. Content, URLs and search metadata arrive exactly as
they were.

The work is a short intake, then six phases in a fixed order. This file covers
the phases, the project record and the measuring tools. Each platform has a
reference with its own detail on top; read this file first, then that one.

| The source                                                                                        | Its reference             |
| ------------------------------------------------------------------------------------------------- | ------------------------- |
| Webflow, on any class system: Client-First, `u-` utilities, `cc-` combo classes with a grid, none | `references/webflow.md`   |
| WordPress: a block theme, a classic theme, Elementor, Divi, Bricks                                | `references/wordpress.md` |
| Framer                                                                                            | `references/framer.md`    |
| Anything else: Wix, Squarespace, static HTML                                                      | `references/other.md`     |

Only `u-` is a utility system. `cc-` is a combo-class system built around a
`row` and `col-*` grid, and the Webflow reference treats it as one.

A request for one part alone goes to that part's skill: the design system to
`/trix-style-guide`, the CMS to `/trix-cms`. This skill calls both.

## The source stays as it was

How the site is built becomes Trix's: components, tokens, plain CSS, Trix's
class names, and behaviour written as our own code in place of the platform and
its libraries. What the site does, how it looks and where it runs stay the
owner's (`TRIX.md` → The owner's choices). So the rebuild keeps, as the source
has them: pages and URLs, headings and alt text, metadata and robots rules,
icons, motion and its reduced-motion handling, colours, spacing and
breakpoints, every control and widget, tracking scripts, and the cookie banner
or the lack of one.

Where Trix would do better, the change is a suggestion, never an edit:

1. **List it for the owner:** what Trix recommends, one line on why, and what
   saying no keeps. Each phase report carries the list.
2. **Apply it only on a yes.** No, or no answer, leaves the source as it was.
3. **Record the answer,** who gave it and the date, in `PROJECT.md`: under
   **Choices** for a setting in `src/consts.ts`, under **Decisions** for
   anything else. Working unattended, put the question under **Still open**,
   and the source stays as it was.

A suggestion reads like this: "Skip link. Trix recommends one, so keyboard and
screen reader visitors can pass the nav. No keeps the source, which has none."

How the rebuild is built is Trix's, so CMS-ready is never asked
(`TRIX.md` → CMS-ready). The source's copy becomes the defaults of props, never
text in a page. If the source has two `<h1>`s or an empty `alt` on content, the
source stays as it was, and where `npm run seo` reports it, set `CMS_READY` to
`false`. The checks then warn and nothing fails. Record why in `PROJECT.md`:
under **Decisions** when the owner kept it, under **Still open** when no one
has answered (an unattended run, or a suggestion still open). When the owner
later says yes to the fix, make it and set `CMS_READY` back to `true`.

A source value that `npm run check` would reject stays, with its mark:

- `/* kept from the source — why */` on the line of a px length or a media
  query;
- `/* contrast: accepted — why */` on a colour role's line in
  `src/styles/themes.css`;
- `package.json` → `trix.allow` for a package or a script's host, with the
  reason as its value.

The platform references follow this rule throughout, and don't repeat it.

## The project record

The migration remembers through `PROJECT.md`, so your first act is to open and
read it. Each answer goes in as soon as it arrives: which sources exist and
their paths on disk, every decision, how far each page has got. Its `Migration`
section belongs to this skill.

This matters more here than anywhere. Once the old site is switched off, an
answer nobody wrote down can no longer be checked against anything.

## The order of work

| Stage                  | What it does                                                                                                       | Ends when                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| **Intake**             | gathers the sources, runs the inventory, sets the choices to match the source, settles what Trix has no answer for | the inventory has run; the choices match the source; every such feature has an agreed approach on record |
| **1. Style guide**     | the design system, measured: tokens, themes, fonts, brand assets                                                   | `verify.ts` reports every check identical                                                                |
| **2. Preparation**     | once for the whole site: images, icons, class map, variable map, component list                                    | the maps exist; every in-scope asset is local                                                            |
| **3. Pilot**           | the home page with the navigation and footer, finished                                                             | every item of the pilot sign-off holds, the owner's review included                                      |
| **4. Remaining pages** | every other page, one at a time, through the pilot's steps                                                         | per page: content parity, and the page marked signed off                                                 |
| **5. Wiring**          | CMS, forms, lists, redirects, SEO                                                                                  | counts equal; each form and redirect tested; SEO parity clean                                            |
| **6. Launch**          | the switch to the new site                                                                                         | the live checks pass                                                                                     |

Two rules keep the order honest. Nothing is rebuilt before intake is over. And
before the pilot's sign-off, no phase is applied to every page at once. Only
the substitution all pages depend on (the tokens, the two rename maps, the
assets) is done site-wide, a single time, ahead of the pilot.

### Reporting

Close every phase with a report: the work done, the checks run with their
figures, the decisions taken, the suggestions waiting for the owner's answer,
and what is still open. Open items may remain, as long as each one is listed.

## Intake

### Five sources

Ask for all five before anything else, and write each one under `PROJECT.md` →
**Sources** as it arrives, local paths included.

1. **The live URL.** It is the site as visitors get it, and the only place its
   motion can be watched.
2. **Platform access:** an editor invite on Framer, the Webflow MCP on Webflow,
   admin access or the REST API on WordPress. Settings made per instance and
   CMS bindings live there and nowhere else.
3. **The content:** a CSV file for each collection, a WXR file from WordPress,
   or access to the API.
4. **A code export,** where the platform gives a usable one. Webflow does;
   Framer and WordPress don't; a static HTML site is its own export.
5. **The redirects:** the 301 list the platform already holds. Of the five,
   this one can least afford to wait. Most platforms offer no API for it, it
   disappears along with the old site, and without it every link left over
   from earlier redesigns breaks.

Without platform access, per-instance settings and bindings can only be
guessed. On Webflow that is a stop: the Webflow MCP is required, as
`references/webflow.md` says, so tell the owner and wait. On other platforms,
carry on from measuring the rendered site, as `references/other.md` does, and
tell the owner what that costs: every setting and binding becomes an inference.

### Inventory

```bash
node scripts/measure/inventory.ts --url <site url>
node scripts/measure/inventory.ts --dir <export folder>   # as well, when there is an export
```

It writes `.trix/inventory.json` and prints a summary: the platform, the CSS
framework and libraries (its `Built with` line), the number of pages, the
forms, the hosts serving images and scripts, and the fonts.

### The choices

`src/consts.ts` holds the parts of Trix a site may or may not want (`TRIX.md` →
The owner's choices). Before anything is rebuilt, set each one to what the
source does, and write each under `PROJECT.md` → **Choices** as "kept from the
source", with the date. A setting the owner has already answered keeps their
answer. Each one that differs from Trix's recommendation goes on the list of
suggestions. `THEME_IN_MENU` has no Choices line: write it under **Decisions**.

| Setting          | Set to                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `COLOR_MODE`     | `light` or `dark`, whichever the source shows; `auto` only if it follows the visitor's system                                              |
| `THEME_TOGGLE`   | `true` only if the source has a light and dark switch                                                                                      |
| `PHOSPHOR_ICONS` | `false`: the source's icons stay its own ([Images and icons](#images-and-icons))                                                           |
| `THEME_IN_MENU`  | `true` only if the source's phone menu holds the theme switch; `false` if the switch sits in its bar                                       |
| `STICKY_NAV`     | `true` if the nav stays at the top while the page scrolls; `false` if it scrolls away                                                      |
| `SKIP_LINK`      | `true` only if the source has a skip link                                                                                                  |
| `FOCUS_RING`     | `false`: the browser's own ring, with the source's own focus styles moved across with its CSS                                              |
| `REQUIRED_MARK`  | `true` only if the source puts an asterisk after a required field's label                                                                  |
| `PREFETCH`       | `true` only if the source loads a page when a link to it is hovered                                                                        |
| `PAUSE_BUTTONS`  | `true` only if the source's marquees and autoplaying videos have a pause control; one that differs from the rest sets `pauseButton` itself |
| `DEMO_PAGES`     | `false` unless the owner says yes; `astro dev` serves `/style-guide`, which `classes.ts` and `variables.ts` measure, either way            |

The rest of `PROJECT.md` → Choices (security headers, Cloudflare and its logs,
the weekly checks) is about where the site runs and how it is checked. Ask
whichever is still open, with Trix's recommendation, and leave it off until a
yes.

### What Trix has no answer for

E-commerce, memberships, gated pages, logic and automation, multi-language, and
the platform's own site search have no counterpart in Trix. Each one changes
what the project is. When the inventory or the owner turns one up, stop, agree
an approach with the owner before anything is rebuilt, and write it under
`PROJECT.md` → **Out of scope**.

## Phase 1: Style guide

Run `/trix-style-guide`. It measures the live site and turns it into the design
system: tokens, themes, fonts and the brand assets (favicon, Webflow's webclip
or touch icon, the OG image). It writes two style files to `src/styles/`,
`tokens.css` plus `themes.css`; then it fills `PROJECT.md` → Design system.

The phase ends when `verify.ts` (`scripts/measure/verify.ts`, which the style
guide skill runs) reports every check identical.

## Phase 2: Preparation

The work every page relies on, done once for the whole site.

The maps measure a page of the project, so start the dev server first:

```bash
npx astro dev --background
npx astro dev status   # prints the dev address
```

The address is `http://localhost:4321` unless something else held the port.

### Rename maps

```bash
node scripts/measure/classes.ts --source <live page url> --local <dev address>/style-guide
node scripts/measure/variables.ts --source <live page url> --local <dev address>/style-guide
```

With a code export, `--dir <export folder>` takes the place of `--source`, and
`--page` picks the page to read. Given neither `--source` nor `--dir`, or no
`--local`, the scripts print their usage and stop.

- `classes.ts` pairs classes by what they compute, never by what they are
  called, and writes `.trix/class-map.md` and `.trix/class-map.json`. Rename a
  class only as the map says. Two classes with the same name are no evidence.
  The script's console output ends with a `Same name, different effect` list:
  Trix classes that share a source class's name yet compute something else.
  Those are where a rename by name goes wrong; in the map file, their rows read
  `renamed (same name differs!)`.
- `variables.ts` pairs the source's variables with Trix tokens by value, and
  writes `.trix/variable-map.md`, `.trix/variable-map.json` and
  `.trix/rename-variables.sed`. Run `rename-variables.sed` over CSS as you move
  it into components: it turns the source's `var()` references into Trix
  tokens.

### Images and icons

Every image on an in-scope page comes into the project now, at its original
resolution and never as a downsized copy. Download whatever the platform's CDN
still serves: those files stop loading the day the old site goes. If an export
refers to an image it doesn't contain, note it.

- Rename each file for what it shows, and file it under
  `src/assets/pages/<page>/`, in `images/`, `graphics/` or `logos/`. A file that
  two or more pages use goes in `shared/` (`src/assets/shared/`). The rules are
  in `TRIX.md` → Assets.
- Images render through `media/Img`: Astro optimises the file and writes the
  `srcset`.
- Keep the source's alt text as it is, an empty `alt=""` included: an image
  the old site marked as decoration stays decoration. Where an image has no alt
  or only a file name, suggest one to the owner and write it on a yes
  (`TRIX.md` → Alt text). An empty `alt` on content that stays sets
  `CMS_READY` to `false` ([The source stays as it was](#the-source-stays-as-it-was)).
  `compare-pages.mjs` lists every live alt text the local page is missing.
- The source's icons stay its own. Each SVG goes in `src/assets/icons/` and is
  passed as `<Icon src>`; an icon font's glyphs become SVG files of the same
  drawings, kept the same way. Phosphor's `<Icon name>` in their place is a
  suggestion (`PHOSPHOR_ICONS`).
- A file served as it is, such as a PDF or a video, keeps the address the
  source gave it on its own domain: the same path in `public/`, or a 301 in
  `public/_redirects`. A file the platform served from its CDN had an address
  that ends with the platform, and may take a name for what it shows.

### The component list

First map the elements to components (`TRIX.md` → CMS-ready; this is not
`.trix/inventory.json`, the site's page inventory), and record each miss in
`PROJECT.md` → Decisions. Then plan one content block for each distinct block
the source is made of, in `src/components/content/`, or in `section/`
(`src/components/section/`) when its code acts on the section element itself.
Its copy is props, each default the source's text. On Webflow, `split-css.mjs`
sorts the site stylesheet into those blocks:

```bash
node .agents/skills/trix-migrate/scripts/split-css.mjs <css file>
```

On other platforms, list the distinct section structures the pages are made
from. The inventory doesn't record sections; `references/other.md` rebuilds
each one from `design.ts --pages`, the inventory's content, and a screenshot at
desktop and phone width.

Preparation ends when both maps exist and every in-scope asset is local.

## Phase 3: Pilot

The home page (`src/pages/index.astro`), with the site's navigation and
footer, carried all the way: Trix components throughout, each block's CSS in
its own component file, the content bound (CMS lists show the items the source
page shows until Phase 5 imports the collections), the motion running. Then
everything stops for the owner.

Building one page first is cheaper than it looks. A mistake costs one repair for
every page it reached before anyone noticed. Say the pilot's testimonials are
copied across as plain divs instead of being built on `Card`. Found at the
owner's review, that is one component to correct. Found after thirty pages have
reused the pattern, it is thirty pages to edit and thirty comparisons to run
again. The home page makes the best pilot because nearly every component the
library ships turns up on it somewhere, and the navigation and footer appear on
every page.

### Assembling a page

- The chrome never goes in a page file. The navigation lives in
  `global/Nav.astro`, the footer in `global/Footer.astro` (both under
  `src/components/`), and the frame around every page in `BaseLayout`.
- A page writes only the content blocks, one after another. The library's parts
  go inside the blocks: `Section`, `Grid`, `ContentWrapper`; `Eyebrow`,
  `Heading`, `Paragraph`; `Img`, `Card`, `Button`, `ButtonWrapper`; any other
  component that fits. For method, see two sections
  of `TRIX.md`: Building a page, and Components you build yourself.
- Classes are renamed from `.trix/class-map.md`, variables by
  `rename-variables.sed`.
- CSS you move goes in the file of the component it styles, as a
  `<style is:global>` block wrapped in `@layer components` (`TRIX.md` → Styling
  acceptance list). A page never gets a stylesheet.

### Spacing direction

Source sites tend to space blocks with a `margin-bottom` on the earlier one. In
Trix the later element carries the space, through the `--*-margin-top` tokens
and rules such as `.heading:has(+ .text)`, and a container spaces its children
with `gap`. Keep the measured amount; only the element that holds it changes.

### Builder wrappers

A div whose only purpose was to give one heading or paragraph a flex context is
deleted, along with its CSS rule. They are easy to spot by class:
`elementor-widget-container` (Elementor), `heading-wrapper` (Client-First),
`u-heading` (Webflow's `u-` system).

### Motion

Watch every animation on the live site before rebuilding it, and note under
`PROJECT.md` → Migration → Animations what moved, by what means, and what does
the job in Trix. Easing and timing are the source's, measured live, and the
result moves as the original does. Smoother motion than the source's is a
suggestion.

Pick the lightest tool that reproduces each effect, with scroll-driven
animation and plain CSS transitions ahead of any script:

| On the source                             | In Trix                                                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| a fade-up reveal, on its own or staggered | the `animate` prop, with the `--reveal-*` tokens set to the source's timing                              |
| a hover effect                            | CSS                                                                                                      |
| an element pinned while the page scrolls  | `position: sticky`                                                                                       |
| motion scrubbed by the scroll position    | described, its values confirmed, then built with `animation-timeline`                                    |
| any other effect a scroll triggers        | an `IntersectionObserver` inside the element's own component                                             |
| a choreographed timeline                  | described, its values confirmed, then scripted with the Web Animations API in the component's `<script>` |

A platform's motion engine (Webflow IX, the appear effects of Framer Motion)
is left behind. Rebuild each of its effects from the table above in the
element's own component; a script there selects its targets through data
attributes.

The same holds for libraries. GSAP, Lenis, Swiper, Finsweet Attributes and
jQuery are never installed, imported or loaded; what they did is rebuilt as
Trix code (`TRIX.md` → Behaviour: our own code), and `references/webflow.md`
gives the replacement for each. `npm run check` fails on an `fs-` attribute, an
import nobody approved, or a `<script src>` from another host.

Every animation moves `transform` and `opacity` wherever they give the same
motion, and never reads and writes layout in a loop. Reduced motion is handled
as the source handles it: where the source has no reduced-motion version, none
is written, and Trix's is a suggestion. Trix's own components (the `animate`
prop, `Marquee`, `Slider`) already hold still under it; where that differs from
the source, say so in the report.

### Pilot sign-off

Run the comparison against the live page:

```bash
node .agents/skills/trix-migrate/scripts/compare-pages.mjs --live <url> --local <url> --shots
node .agents/skills/trix-upgrade/visual-check.mjs source --old <live url> --pages <path>
```

`compare-pages.mjs` counts what a visitor sees: nothing `hidden`, in a closed
dialog or in a `<template>`, and no `<option>` text. Words and form fields count
inside `<main>` when both pages have one; otherwise the whole page counts, and a
cookie banner or footer form on one side only shows as a difference. With
`--shots`, it also saves screenshots of both pages in `.trix/compare/<slug>/`,
at 1440px and 390px. Then check every item:

- [ ] `compare-pages.mjs` reports content parity exact.
- [ ] `visual-check.mjs source` has been run on the pilot at every width, and
      each view's difference in `.trix/visual/report.html` is fixed or
      explained. A mask for live content (a feed, an ad, a date) goes in
      `.trix/visual.json`, with its reason in `PROJECT.md` → Decisions.
- [ ] Every section, heading, eyebrow and button is a Trix component.
- [ ] The chrome lives in the layout.
- [ ] No source class, source variable name, platform data attribute or
      platform script is left. Prove it by grepping `src/` for every prefix the
      platform's reference lists, not by eye, skipping only any platform files
      that later pages still need; the platform's reference names them and says
      when they go. On Webflow that means `w-`, `u-`,
      `data-wf-*`, `data-w-id` and `webflow.js`; a `u-` class with no Trix
      counterpart may stay only when it is listed with its reason.
- [ ] The motion runs as the source's does: the same timing and easing, and
      reduced motion handled as the source handles it.
- [ ] Nothing differs from the source without the owner's yes. Each suggestion
      is listed for them, and each answer is in `PROJECT.md`.

Then run `npm run check`, `npm run build` and `npm run seo`, which audits the
built `dist`, and make each line hold (`TRIX.md` → CMS-ready has the detail):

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
- [ ] `npm run check` passes, with no CMS-ready warning left to clear, and `npm run seo` passes.

An exception kept from the source, recorded in `PROJECT.md`, does not stop the
sign-off.

Last, the owner's review, after every check above:

- [ ] The owner has reviewed the pilot, and every change they asked for is in.

This is a hard stop. Ask the owner for a review, and leave the second page
alone until the review is done and its changes are made.

## Phase 4: Remaining pages

Every other page follows, one at a time, each through the pilot's steps and
its sign-off. Each page's sign-off runs the same `source` check for its path.
A need the pilot never settled is decided once, written into `PROJECT.md`, and
applied on every page from then on. When a page reaches content parity, mark it
signed off under `PROJECT.md` → **Pages**.

### Markup fixes

An export is nested divs, and nobody comes back later to tidy it, so fix the
markup while translating each page. These fixes change the markup, not what
the page shows or says:

- A CMS detail page's text sits in an `<article>` inside its section, so
  `<main>` still holds only sections, with its dates in `<time datetime>`.
- Rows and columns of data are a `<table>`, even where the export built them
  from divs or a grid (a pricing comparison, a spec sheet). Column headings are
  `<th scope="col">`, a row's label is `<th scope="row">` and the rest are
  `<td>` (`TRIX.md` → Building a page).
- Every link with `target="_blank"` carries `rel="noopener"`.
- A `noindex` that only the export or staging added goes; one the live page
  has stays.

Heading levels stay the source's, gaps and extra `<h1>`s included. The look
comes from `variant` and the level from `tag`, so each is set from the source.
One `<h1>` per page, with levels that step down without a gap, is a suggestion:
name the pages it would change. Two `<h1>`s kept from the source set
`CMS_READY` to `false` ([The source stays as it was](#the-source-stays-as-it-was)).

## Phase 5: Wiring

### CMS content

`/trix-cms` has the procedure. Read the CMS through the API the platform offers,
or from a complete export. Where the content ends up is the owner's call:

- typed content collections, with every image and file fetched into the
  project;
- headless, so editors keep the CMS they know;
- a new headless CMS, such as Sanity.

`/trix-cms` → `references/importing.md` says what makes the rebuilt site
importable.

The counts must equal the source's exactly. `scripts/cms/verify.ts` proves it,
or the counts the new CMS reports.

### Lists

An export never holds a list's filters, sorts or limits; they live in the
platform. Find each one there and write it in `PROJECT.md` → List filters and
sorts.

- A list narrowed at build time uses `.filter()` and `.slice()`, and pages
  built ahead of time come from `paginate()`.
- A list the visitor narrows, searches, sorts or pages through is `Filter`,
  `FilterField` and `FilterItem`, with `paging` for load-more and numbered
  pages.
- Controls a static build can't run by itself (empty states, pagination,
  filters) are built, each doing what the source's did. One not built yet goes
  under `PROJECT.md` → **Still open**, and the owner decides whether the page
  waits for it. A control that does nothing on the source stays as it is;
  removing it is a suggestion.

### Forms

Inventory every form: its fields, its validation rules and where its entries
go. Pick the provider with the owner, and record it under `PROJECT.md` →
Forms. A form's labels, placeholders and messages are props of the content
block that holds it; each field's `name` and value stay as the source has them.
Then submit each form and follow it through to its destination.

### Redirects

Redirects go in `public/_redirects`, which Cloudflare and Netlify answer with
real 301s. The file holds the platform's existing 301 list as it is. The move
itself changes no URL; a URL the owner agrees to change gets its 301 here too.

Keep the source's URL form. Trix answers without a trailing slash (`/about`,
not `/about/`), so a source whose URLs end in a slash changes `trailingSlash`
and `build.format` in `astro.config.mjs`, as `/trix-seo` explains. Test every
redirect.

### Search metadata

Titles and descriptions are carried over page by page from the source, never
written afresh. `/trix-seo`'s parity script proves it; never judge it by eye.

`scripts/seo/parity.ts` checks every indexable old URL: that it still answers,
directly or through a redirect, and whether its `noindex`, title, description,
`<h1>` and structured-data types match. It sorts each URL as **same**,
**changed** or **lost**, and exits with an error on any **lost** one. Canonical
tags, Open Graph, the sitemap and robots.txt are a separate matter:
`npm run seo` (`scripts/seo/audit.ts`) checks them against Trix's own rules,
not against the source. For a comparison by hand, `.trix/inventory.json` holds
each source page's title, description, canonical, `og:image` and robots.

Wiring ends when the counts are equal, each form and each redirect has been
tested, and SEO parity is clean.

## Phase 6: Launch

The old site stays published until the new one passes its live checks. Before
and after the switch:

- [ ] Every page is signed off in `PROJECT.md` → **Pages**.
- [ ] `npm run check` and `npm run build` are clean.
- [ ] `npm run seo -- --production` passes.
- [ ] `scripts/seo/parity.ts`, run from the old live site against staging,
      shows no **lost** URL, and every title or description it marks
      **changed** has been confirmed.
- [ ] `SITE_URL` in `src/consts.ts` holds the production domain; the canonicals
      and the sitemap are built from it.
- [ ] robots.txt allows indexing in production. `src/pages/robots.txt.ts`
      always serves `Allow: /`; a staging copy kept out of search has a
      `Disallow: /` added by hand, which must not reach production, and
      `npm run seo -- --production` fails if it does.
- [ ] The 404 page is in place (`src/pages/404.astro`).
- [ ] The redirects are deployed and tested, from the old URLs and the new.
- [ ] The forms are tested on production.
- [ ] Analytics, the tag manager and every other service run as they did on
      the source, consent included. A banner the source had stays, through
      `/trix-consent`: its own consent platform, or its banner rebuilt. Where
      it had none, none is added. A script the source loaded without consent
      sits in `BaseHead` as the source loaded it, never inside another
      component, with its host in `package.json` → `trix.allow`
      (`TRIX.md` → Services and exceptions). A banner or consent gating the
      source lacked is a suggestion.
- [ ] `DEMO_PAGES` is `false`, unless the owner said yes to keeping the demo
      pages.
- [ ] `visual-check.mjs source --new-dir dist` over every page in
      `.trix/inventory.json`: every source page has a Trix page, and each
      difference is explained, each mask's reason being in `PROJECT.md` →
      Decisions. Then archive `.trix/visual/source/` (the PNGs and their JSON)
      somewhere lasting, such as the project's shared drive: `.trix/` is
      git-ignored, so the shots exist only on this machine, and they are the
      one record of the old site once it is switched off.
- [ ] A day before the switch, the DNS TTL is down to 300 seconds; the DNS
      moves afterwards.
- [ ] The new sitemap is submitted to Search Console, and coverage is watched
      for four weeks (`/trix-seo` → launch handoff).

## Using this without skill loading

An agent that loads skills, such as Claude Code or Codex, picks this one when a
task fits; call it by name with `/trix-migrate` in Claude Code or
`$trix-migrate` in Codex. Without one, every step works by hand: the guide and
its references are Markdown, and the scripts run on Node.

The measuring scripts drive a local Chrome or Edge through `playwright-core`,
and so does `visual-check.mjs source`.
With neither installed, `npx playwright install chromium` provides Chromium.
`compare-pages.mjs` looks for a Chrome-type browser at a few fixed paths, and
leaves out its screenshots when it finds none.
