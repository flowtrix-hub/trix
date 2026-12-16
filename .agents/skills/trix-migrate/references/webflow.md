# Webflow onto Trix

`SKILL.md` comes before this reference, which adds what only Webflow needs. It
holds for every Webflow class system: Client-First, Relume, `u-` utilities,
`cc-` combo classes with their grid, or a hand-built site using none.

The site arrives as its source has it, and anything Trix would do better is a
suggestion for the owner (`SKILL.md` → The source stays as it was). Every rule
below works inside that one.

Component paths start from `src/components/`, so `wrapper/Section` means
`src/components/wrapper/Section.astro`. Every folder there is lowercase;
`Button.astro` sits at its root.

## Stop until the owner answers

- **No Webflow MCP connection.** Stop, tell the owner, and wait for it.
- **Logic, Memberships, native search or Ecommerce.** Trix has nothing for any
  of them. Stop and agree a plan with the owner. Write the plan into
  `PROJECT.md`. Rebuild nothing until then.

The scanner flags Ecommerce through `w-commerce` and `w-checkout`.

## Sources

| Source                | What it holds                                                                                                      | Where it comes from                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Code export, unzipped | the published HTML, CSS, JS and images                                                                             | Site settings → Export code                       |
| Collection CSVs       | the items, one file per collection; the collection ID is in the file name and in the `Collection ID` column        | CMS → each collection → Export                    |
| Redirect CSV          | 301s set in Webflow                                                                                                | Site settings → Publishing; its Export CSV button |
| Published site        | motion; the rendering visitors receive                                                                             | the live URL                                      |
| Webflow MCP           | Variables, their collections and modes; prop values per instance; bindings to the CMS; each list's filter and sort | the agent's link to the Webflow project           |

- All five are required. The Webflow MCP is mandatory.
- The live site is the rendering reference. Motion can be watched there and
  nowhere else.
- Export the redirect CSV before anything else: no API returns Webflow's 301
  redirects.
- Record each source under `PROJECT.md` → Sources on arrival, beginning with
  where the export and the CSVs sit on disk.
- `/trix-cms` links a `references/webflow.md` of its own,
  `.agents/skills/trix-cms/references/webflow.md`, which is a different file.
  Its `#what-the-api-does-not-hold` section is the one `/trix-cms` cites.

## What each stage produces

| Stage      | `SKILL.md` phase                    | Produces                                                                                                                                                                                        | Checked against                  |
| ---------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Groundwork | 2, Preparation                      | breakpoints on the source's values; the variable map and its sed file; the class map; margin tokens; fonts checked; images, icons and the export's global files placed; the stylesheet's groups | —                                |
| Pass 1     | 3, Pilot; then 4, Remaining pages   | one page file per exported page: HTML, CSS and JS ported unchanged, with the components identified by name swapped in                                                                           | the live site                    |
| Pass 2     | 3, Pilot; then 4, Remaining pages   | the same page on Trix variables, classes and components, its JS inside the components                                                                                                           | pass 1                           |
| Pass 3     | 5, Wiring, once the pages are built | routes, forms and CMS data connected                                                                                                                                                            | the live pages, list lengths too |

- Groundwork is done once, before any page, and it is the only work that
  touches every page.
- The pilot is the homepage with its nav and footer, converted first. It runs
  passes 1 and 2 and stops at the pilot sign-off (`SKILL.md` → Pilot
  sign-off), whose Webflow checks are under
  [Before the second page](#before-the-second-page).
  Its CMS list items stay as static items, their copy the defaults of props,
  with no `w-dyn-*` class left, until pass 3 brings in the collections. Every other
  page waits for the owner to approve the pilot, then takes the same passes,
  each page finished before the next starts.
- Before a second page starts, the owner reviews the pilot. Expect several
  rounds, and make every change asked for.
- Pass 1 ends at the [Pass 1 gate](#pass-1-gate).
- Pass 2 needs the pass-1 capture, taken before the first swap.

## Groundwork

### The scan

```bash
node .agents/skills/trix-migrate/scripts/webflow-scan-export.mjs <export-dir>
```

Copy the site ID from the report's opening lines and the page IDs from `PAGES`
into `PROJECT.md` → Platform IDs; every MCP call needs both. [Tools](#tools)
says what each section reports.

### The class system

```bash
node scripts/measure/inventory.ts --dir <export-dir>
```

The `Built with` line names the class system.

| System                   | `inventory.ts` detects it by                                        | Other markers                                            |
| ------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------- |
| Finsweet Client-First    | a class starting `padding-global`, `text-size-` or `heading-style-` | `spacer-small` up to `spacer-huge`                       |
| Relume                   | a class starting `relume`                                           | —                                                        |
| `u-` utility system      | the class `u-section`, `u-heading`, `u-text` or `u-container`       | `data-<tier>-columns`; its tiers run `xsmall` to `large` |
| `cc-` combo-class system | a class starting `cc-`                                              | `row` and `col-*`                                        |
| hand-built               | none of the above; the classes carry no prefix                      | —                                                        |

- Markup with `data-*-columns` beside `u-*` classes is the `u-` system.
- Only `u-` is a utility system.
- The class system tells which classes are components. It tells nothing else.
- Every site is measured, whatever its system. Measure before pairing anything.
- First, `/trix-style-guide` fills the token scale with what the site measures.
  `classes.ts` and `variables.ts` then compare against those tokens on the
  `/style-guide` page.
- `u-` components map by structure, ignoring values and names: `u-section` →
  `Section`, `u-heading` → `Heading`.
- The source's values stay. They take the place of Trix's stock spacing scale,
  type sizes and colours.
- All class systems end in the same state.

### Breakpoints

They are set here, once, together with the variables, before the first
component swap.

Webflow's queries are `max-width`, from desktop down; Trix's are `min-width`,
from phone up. Inside `@media`, `em` and `rem` match: both count from the
initial font size.

Webflow's standard queries in the site stylesheet: max-width 479px, 767px and
991px. Read as min-widths they are 480, 768 and 992px. Those are Trix's
defaults, the tokens `--breakpoint-small` (`30rem`), `--breakpoint-medium`
(`48rem`) and `--breakpoint-large` (`62rem`), held by `src/styles/tokens.css`.
If the source uses only those three, the breakpoints stay as they are.

Custom tiers met on Webflow sites: the `u-` system's `20em / 35em / 50em`, set
on containers (`35em` is 560px); Webflow's extra breakpoints, 1280, 1440 and
1920px.

The project adopts the source's values; never the reverse. On other values:

1. Set the `--breakpoint-*` tokens to the source's values. There are three; a
   source with more keeps every one, each extra query written at its own value
   with `/* kept from the source — why */` on its line.
2. Rewrite the literal in every component `@media` to match. Custom properties
   don't work inside `@media`; the value is written out. List the queries with
   `grep -rn "@media (width >= " src/`. Lines under `src/styles/generated/` come
   from the tokens; never edit those by hand.
3. Run `npm run check`. `scripts/conventions.ts` flags any media query off the
   tokens, and must flag none; it lists the kept ones instead.

On a `u-` site each tier becomes a query. Its `data-<tier>-columns` attribute
turns into a `Grid` prop of the same name. The last column is the
`wrapper/Grid` prop.

| `u-` flag | Webflow range       | Trix query                | `Grid` prop |
| --------- | ------------------- | ------------------------- | ----------- |
| `large`   | unqueried (default) | `@media (width >= 50rem)` | `large`     |
| `medium`  | below `50em`        | `@media (width >= 35rem)` | `medium`    |
| `small`   | below `35em`        | `@media (width >= 20rem)` | `small`     |
| `xsmall`  | below `20em`        | none: base styles         | `xsmall`    |

### Variables

```bash
node scripts/measure/variables.ts --dir <export> --page /index.html --local http://localhost:4321/style-guide
```

- Run it after `/trix-style-guide` has filled `tokens.css` with the site's
  values.
- `--source <url>` reads a live page in place of `--dir <export>`. `--local` is
  required; it exits 1 without it or without a source.
- It reads custom properties declared on `:root` or `html`, and resolves each
  at 1440, 992, 768 and 375px, lengths through `width` and colours through
  `color`. Variables whose value series are identical pair up.
- Candidates rank by family first (radius, space, type, palette, theme), then
  by words their names share.
- A palette colour pairs with a swatch, a spacing variable with a `--space-*`
  step, a theme colour with a semantic token.
- A theme colour is never set on `:root`. It goes in `src/styles/themes.css`,
  with a value in every `.theme-*` block.
- It writes `.trix/variable-map.json`, `.trix/variable-map.md` and
  `.trix/rename-variables.sed`.
- The sed file has one `s/var(<source>)/var(<token>)/g` per matched variable,
  longest names first. It takes the first-ranked token and rewrites only a
  `var(<name>)` with no fallback.
- Run the sed file over a component's CSS when its rules arrive, then rebuild
  and compare.
- For each unmatched variable, find out whether the source never uses it or
  Trix lacks the token. Never improvise a token name.

```bash
sed -i '' -f .trix/rename-variables.sed <file>   # macOS (BSD sed)
sed -i -f .trix/rename-variables.sed <file>      # Linux (GNU sed)
```

### Classes

```bash
node scripts/measure/classes.ts --dir <export> --page /index.html --local http://localhost:4321/style-guide --prefix u-
```

- `--source <url>` replaces `--dir <export>`. `--local` is required; it exits 1
  without it or without a source.
- `--prefix` keeps the run to one prefix; left out, every class is measured.
  `--pages /a,/b` reads several source pages. `w-` classes are always skipped.
- Each class is set on a bare `div` at 1440, 992, 768 and 375px, under the
  source's stylesheets and then under Trix's. Two classes pair when they
  compute the same at all four widths.
- It writes `.trix/class-map.json` and `.trix/class-map.md`. Act on every row
  of `.trix/class-map.md` by its status.

| Status                         | Meaning                                                             | Action                                         |
| ------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| `same`                         | Trix has the name minus `u-`, with an identical effect              | remove the `u-` prefix                         |
| `renamed`                      | another Trix class has this effect                                  | use that class                                 |
| `renamed (same name differs!)` | Trix has the name, but here its effect differs                      | use the mapped class, not the name             |
| `no match`                     | no Trix class has this effect                                       | a token, a component rule, or the owner's call |
| `contextual`                   | does nothing on a plain div, or styles only alongside other classes | decide at each use                             |
| `dead`                         | the source CSS has no rule for it                                   | delete the class                               |

Classes a component replaces are never renamed; the component removes them.
They are `u-button-wrapper`, `u-container`, `u-content-wrapper`,
`u-eyebrow-*`, `u-heading`, `u-rich-text`, `u-section`, `u-svg` and `u-text`.

### Margin tokens

| Webflow space                        | Trix holder                                                   |
| ------------------------------------ | ------------------------------------------------------------- |
| `u-container`: gaps between children | `Section` `gap`                                               |
| above a `u-button-wrapper` row       | the `.button-wrapper` default, or `ButtonWrapper` `marginTop` |
| below a `u-eyebrow-wrapper`          | the next heading's `--h*-margin-top`                          |
| the space a `u-heading` leaves below | `--h*-margin-bottom`                                          |
| a `u-text` paragraph right after one | none                                                          |

Set each Webflow margin's value where its row says: a token in `tokens.css`,
or the prop the row names. Add no margin declaration to any component. Then
this prints nothing:

```bash
grep -n margin src/components/typography/Eyebrow.astro
```

The rules in `src/styles/patterns.css` that place these margins:

| Selector                | Sets                                   |
| ----------------------- | -------------------------------------- |
| `.heading:has(+ .text)` | `margin-bottom: var(--_margin-bottom)` |
| `.heading, .text`       | `margin-top: var(--_margin-top)`       |
| `.heading + .text`      | `margin-top: 0`                        |
| `.container > [class]`  | `margin-top: 0; margin-bottom: 0`      |
| `.button-wrapper`       | `margin-top: var(--space-6)`           |

The tokens, held by `src/styles/tokens.css`:

| Item     | Value                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------------------------- |
| Names    | `--<style>-margin-top` and `--<style>-margin-bottom`, 26 in all                                            |
| Styles   | 13: `display`, `h1`–`h6`, `text-xlarge`, `text-large`, `text-main`, `text-small`, `text-xsmall`, `eyebrow` |
| Read via | the `--_margin-top`, `--_margin-bottom` pair each text style sets                                          |

### Fonts, images and icons

- Fonts arrive with the style guide (`SKILL.md` → Phase 1), declared under
  `astro.config.mjs` → `fonts`, their files in `src/assets/fonts/`
  (`TRIX.md` → Fonts). Here, confirm both are present. Then, in one edit of
  `site.webflow.css`, delete every `@font-face` rule and point each Webflow
  family name at the Trix family it became, `var(--primary-family)` or
  `var(--secondary-family)`. That covers `font-family` values and the Webflow
  variables that hold a family. Check:
  `grep -n "@font-face" public/css/site.webflow.css` prints nothing.
- Images and icons come into the project here, as `SKILL.md` → Images and
  icons sets out. Each image file goes under `src/assets/pages/<page>/`
  (`TRIX.md` → Assets).
- The `images/` folder that came with the export stays where the stylesheet's
  `url()`s expect it ([the export's global files](#the-exports-global-files))
  until pass 2 has moved the last rule naming it. Pass 2 then deletes that
  folder and its hash-named files.
- A `url()` is pointed at the file's place under `src/assets/` when its rule
  moves into a component. An inline-style background changes when its markup
  is replaced: the page imports the file and uses its `.src`.
- An image bound to the CMS keeps its original URL until pass 3.

### The export's global files

From Groundwork on, they sit in `public/`, in the folders the export gave
them, so a relative path such as `url(../images/x.jpg)` still resolves.
`TRIX.md` → Assets keeps page imagery out of `public/`; the exception ends with
pass 2, which deletes `images/`. The finishing checks delete `public/css/` and
its `<link>`s, once every rule the stylesheets held is in Trix's layers. Only
the `documents/` folder and the videos moved to `public/video/` stay.

| Piece                           | Sits in                         | Loaded by                                                                                                                                                                                                                                                        | Goes                                                                                                                                                                                                               |
| ------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `normalize.css`                 | `public/css/`                   | a `<link rel="stylesheet">` in `BaseLayout`'s head: no layer                                                                                                                                                                                                     | finishing step 2                                                                                                                                                                                                   |
| `webflow.css`                   | `public/css/`                   | the next `<link>`, the same way                                                                                                                                                                                                                                  | finishing step 1                                                                                                                                                                                                   |
| `site.webflow.css`              | `public/css/`                   | the last `<link>`, the same way                                                                                                                                                                                                                                  | rule by rule in pass 2; the rest in finishing step 3                                                                                                                                                               |
| jQuery                          | Webflow's CDN, as in the export | its `<script is:inline>` in `BaseLayout`, copied from the export's own tag, before `webflow.js`. Groundwork also adds the host of that `src` to `package.json` → `trix.allow`, its value naming jQuery: `"jQuery for webflow.js, until the last page's pass 2"`. | with `webflow.js`                                                                                                                                                                                                  |
| `webflow.js`                    | `public/js/`                    | `<script is:inline src="/js/webflow.js">` in `BaseLayout`                                                                                                                                                                                                        | once the last page's pass 2 has rebuilt every widget ([Embeds and scripts](#embeds-and-scripts))                                                                                                                   |
| `data-wf-site`, `data-wf-page`  | `BaseLayout`'s `<html>`         | read by `webflow.js`; a page passes in its `data-wf-page` while it is in pass 1, and stops once its own pass 2 is done                                                                                                                                           | with `webflow.js`                                                                                                                                                                                                  |
| the `images/` folder            | `public/images/`                | `url()`s in `site.webflow.css`; inline styles                                                                                                                                                                                                                    | pass 2, after the last rule naming it                                                                                                                                                                              |
| the `videos/` folder            | `public/videos/`                | a background video's markup attributes and inline styles: its poster and transcodes                                                                                                                                                                              | `public/videos/` through pass 1; when pass 2 rebuilds the background video on `media/Video`, its transcodes and poster move to `public/video/`, each renamed for what it shows, and `src` and `poster` point there |
| the `documents/` folder, if any | `public/documents/`             | links to the site's uploaded files                                                                                                                                                                                                                               | stays: files served untouched belong in `public/`                                                                                                                                                                  |

The videos' new names change no address the site answered: live served them
from Webflow's CDN (`SKILL.md` → Images and icons).

Pass-1 relative paths in markup rely on the URL shape `astro.config.mjs` sets
by default, `trailingSlash: "never"` with `build: { format: "file" }`. A site
switched to `trailingSlash: "always"` and `format: "directory"` must rewrite
them.

From Groundwork to the finishing checks, a page still in pass 1 can fail
`npm run check` on what the export brought: an `fs-` attribute, a
`<script src>` from another host, a px length in an embedded `<style>`. Pass 2
clears each. The check gates Groundwork's breakpoint step and the finishing
checks, not the passes. New sites ship `.github/workflows/ci.yml`, which runs it
on every push, so expect CI to fail while a page is in pass 1.

### The stylesheet's groups

```bash
node .agents/skills/trix-migrate/scripts/split-css.mjs <css-file>
```

- Its input is the site stylesheet, `site.webflow.css`. `webflow.css` and
  `normalize.css` hold Webflow's base styles. Through passes 1 and 2 they stay
  global and are not split; [Finishing checks](#finishing-checks) settles them.
- Rules on `w-` classes join no group, so the `GROUP` table never lists them.
  Before the finishing checks, move each into the Trix component the scanner's
  `WIDGETS` table names, or into `src/styles/base.css`, its selector aimed at
  the Trix markup.
- Work down the `GROUP` table. Each row is a new component unless
  `.trix/class-map.md` already maps its classes to a Trix component.
  `LIBRARY CSS` groups are rebuilt as [Libraries](#libraries) says.
- Shared and global rules wait for a person to place them; the script assigns
  none. By the end of [Finishing checks](#finishing-checks), each is in a
  component, `src/styles/base.css` or a token.

## Pass 1: page files that match live

### Page files

- Each exported page gets one page file, at its original route.
- The file holds what the export's `main` contained, and nothing else.
- The exported markup keeps its Webflow classes until pass 2.

### Site chrome and the layout

`SITE CHROME` in the scan lists the blocks that repeat across pages.

| Export block                                                 | Destination                              |
| ------------------------------------------------------------ | ---------------------------------------- |
| `page_wrap`, the outermost element                           | `BaseLayout.astro`, edited in place      |
| `header.navbar_wrapper`, a copy in every page                | `Nav`, over its stock body               |
| `main.page_main`                                             | `BaseLayout`, as `<main><slot /></main>` |
| all of `page_main`'s contents                                | the page file, alone                     |
| `footer.footer_wrap`, a copy in every page                   | `Footer`, over its stock body            |
| fixed elements: `guide_wrap`, `u-position-fixed` and similar | `BaseLayout`                             |

- A block marked `identical` is written once: in `BaseLayout`, in
  `global/Nav.astro`, or in `global/Footer.astro`.
- A block with several versions (`N — differs per page`) tends to be an outer
  shell around content. The shell goes into `BaseLayout`, and each page fills
  its `<slot />`.
- Titles and descriptions travel as `SeoProps` (`src/types.ts`) on
  `BaseLayout`, which passes them to `utility/BaseHead`. No other layout prop
  carries them.

```bash
ls src/layouts                      # prints BaseLayout.astro and nothing else
grep -rn navbar_wrapper src/pages   # prints nothing
```

### Components swapped in pass 1

Swap these while porting, once the scan has named the class system:

| Export markup                                                                 | Trix component                                                        |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `button_main_wrap`, with its `clickable` overlay                              | `Button`, at the root of `src/components/`                            |
| an SVG classed `u-svg`                                                        | `media/Icon`                                                          |
| a plain `<img>`                                                               | `media/Img`, its file placed in [Groundwork](#fonts-images-and-icons) |
| all four `u-eyebrow-*` classes as one unit                                    | `typography/Eyebrow`                                                  |
| a `u-heading` div wrapping an `<h1>`–`<h6>`                                   | `typography/Heading`                                                  |
| a `u-text` element                                                            | `typography/Paragraph`                                                |
| a `u-rich-text` block                                                         | `typography/RichText`                                                 |
| a `u-button-wrapper` row                                                      | `wrapper/ButtonWrapper`                                               |
| `u-content-wrapper`                                                           | `wrapper/ContentWrapper`; `u-layout-column-*` picks its `variant`     |
| `u-section`; inside it `u-container`, `u-section-spacer`, `u-background-slot` | `wrapper/Section`                                                     |

- `Heading` takes `tag` from the `<h1>`–`<h6>` inside the `u-heading` div, and
  `variant` from the div's `data-wf--typography-heading--variant`. The div
  goes.
- The CSS of these classes belongs in the component, never in a page `<style>`.
- The `u-button-wrapper`, `u-heading` and eyebrow rules overwrite the
  component's shipped rules. Move them in the [moved-CSS form](#moved-css),
  cutting them from `site.webflow.css` in the same edit; the eyebrow ones go
  into `typography/Eyebrow.astro`.

### Webflow's scaffolding

Keep what renders on screen; delete wrappers that render nothing.

The exported button, collapsed into `Button`:

| Export element                                                                            | Fate                       | In Trix                                                                                                                                              |
| ----------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button_main_wrap`, carrying `data-wf--button-main--variant`                              | becomes the component      | `Button`, with `variant` and `emphasis` from its attribute, `element` (`link` or `button`) from whether it links; it renders one `<a>` or `<button>` |
| `clickable_wrap u-cover-absolute`, holding an empty `clickable_btn` with the `aria-label` | deleted, with all it holds | —                                                                                                                                                    |
| `button_main_element`, around `button_main_text` (`aria-hidden="true"`)                   | wrappers deleted           | `button_main_text`'s words fill `Button`'s slot; `aria-hidden` is not copied, so the accessible name survives                                        |
| `button_main_arrow`, an SVG                                                               | kept                       | `media/Icon` inside the button beside visible words; with no text, `Button variant="arrow"`, icon-only, named by `label`, turned by `direction`      |
| anything else in a custom button                                                          | kept                       | a new prop, where `Button` lacks one                                                                                                                 |

The eyebrow, heading and text classes:

| Webflow class                      | In Trix                                            |
| ---------------------------------- | -------------------------------------------------- |
| `u-eyebrow-wrapper`, the outer one | removed, element and rule                          |
| `u-eyebrow-layout`, the real root  | renamed to the `.eyebrow_wrap` class               |
| `u-eyebrow-marker`                 | renamed to the `.eyebrow_marker` class             |
| `u-eyebrow-text`                   | renamed to the `.eyebrow_text` class               |
| `u-heading`                        | removed; the `<h1>`–`<h6>` itself takes `.heading` |
| `u-text`                           | removed; the `<p>` itself takes `.text`            |

- An exported eyebrow nests wrapper → layout → marker, then text.
- `.eyebrow_wrap` is `display: inline-flex` and has no `width: 100%`.

### Pass 1 gate

`webflow.js` stays through pass 1 while any widget still relies on it.

```bash
# exits 0, every count equal
node .agents/skills/trix-migrate/scripts/compare-pages.mjs --live <live url> --local <local url> --shots
# on a u- site, prints nothing; a hit is a pass-1 swap still to make, before pass 2
grep -rnE "u-(section|heading|text|eyebrow|button-wrapper|content-wrapper|rich-text|svg)|button_main_wrap|clickable_" src/components src/pages
```

- Keep the screenshots and the parity report: pass 2 compares against them.
- The last pattern ends in `clickable_`, matching `clickable_wrap` and
  `clickable_btn`: on stock Trix the bare word `clickable` also hits the
  comment on the pause button's `z-index` in `media/Video.astro`.

## Pass 2: Trix throughout, identical to pass 1

Its input is every band of every page, whether or not it still carries export
classes after the [Pass 1 gate](#pass-1-gate): each becomes a content block, so
a band built only from pass-1 swaps leaves the page file too.

### Capture and compare

Compare against pass 1, never against live.

```bash
node .agents/skills/trix-upgrade/visual-check.mjs capture before   # once, before pass 2
node .agents/skills/trix-upgrade/visual-check.mjs capture after    # after each swap
node .agents/skills/trix-upgrade/visual-check.mjs compare          # after each capture after
```

Run `compare` until it exits 0. For each view it marks, find the token value or
prop that differs from the source, correct it, and capture `after` again.

### One component at a time

| Input       | From                                              |
| ----------- | ------------------------------------------------- |
| its classes | `.trix/class-map.md`, grouped by `split-css` stem |
| its rules   | `split-css --prefix <group>`                      |
| its values  | the scanner's `COMPONENTS` tally                  |

These edits land in one change:

| File                                                  | Edit                                                                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| the page file                                         | the export markup becomes the content block's tag, with no export class left                                                        |
| the component file, shipped or [new](#new-components) | the rules pasted in the [moved-CSS form](#moved-css); each tally value as a prop option ([Props and variants](#props-and-variants)) |
| `site.webflow.css`                                    | the same rules cut out                                                                                                              |
| `tokens.css`                                          | each margin's value ([Margin tokens](#margin-tokens))                                                                               |

Gate: `visual-check.mjs compare` exits 0.

### Moved CSS

- Layers, in order: `base`, `patterns`, `components`, `utilities`.
  `src/styles/global.css` sets the order.
- Component CSS goes in `<style is:global>`, inside `@layer components { … }`.
  (A plain, unlayered `<style>` appears in the library only for `<noscript>`
  fallbacks.)
- Paste the rules with their inner class names and declarations unchanged.
- Cut each rule from `site.webflow.css` within that edit. The site stylesheet
  sits in no layer, so a copy left there wins.

Check: rerun the `split-css` overview; the group you moved is no longer listed.
A group it still lists is CSS still held globally.

### New components

- A block no mapping covers becomes a new component.
- One class family is one component, even next to a similar Trix component.
- File name: the root class in PascalCase. Drop the `_wrap` suffix, which is
  Webflow's structure.
- Location (`TRIX.md` → Components you build yourself): a content block goes in
  `src/components/content/`; a component that acts on its section goes in
  `src/components/section/`.
- Decorative artwork made of real elements, resizing as one unit, goes to
  `/trix-scaling-graphic`.

| Part   | Source                                                               | Into the component                     |
| ------ | -------------------------------------------------------------------- | -------------------------------------- |
| CSS    | `site.webflow.css`; the family's `split-css --prefix <group>` output | `<style>`                              |
| JS     | `u-embed-js` code, or its counterpart in `webflow.js`                | `<script>`                             |
| markup | the page's stack of divs                                             | the template                           |
| copy   | the text and images in that markup                                   | props, each default the source's value |

All three move in one edit, after which the page holds just the component's
tag.

### Props and variants

Each exported component instance carries one `data-wf--<component>--<prop>`
attribute per prop. Bindings are dropped; names are kept.

| Export prop (`data-wf--<name>--<prop>`) | Trix                                                            |
| --------------------------------------- | --------------------------------------------------------------- |
| `button-main`                           | `Button` `variant` and `emphasis`                               |
| `layout`                                | `ContentWrapper` `variant`; a `-reversed` value sets `reverse`  |
| `button-wrapper`                        | `wrapper/ButtonWrapper`                                         |
| `section`                               | `Section` `theme`                                               |
| `form-input`                            | `form/Input`                                                    |
| `spacer`                                | `Section` padding; `page-top` → `navoverlap`, `main` → `medium` |
| `form-label-text`                       | the `labelHidden` prop                                          |
| `typography-heading`                    | `Heading` `variant`, with the same values                       |
| `typography-paragraph`                  | `Paragraph` `variant`: `large`, `inherit`, `small`              |
| `u-text-style-*` classes                | the `text-style-*` utilities                                    |

The values these export props take:

```text
button-main            link*, primary, secondary, tertiary
form-label-text        hidden
layout                 stack, auto-width, card, sticky-*; columns, breakout, contain
section                brand, dark, inherit
spacer                 large, small, none; main, page-top
typography-heading     h1–h6, display
typography-paragraph   text-large, inherit, text-small
```

The values Trix accepts:

```text
Button              variant                    main, link, play, close, arrow
                    emphasis                   primary, secondary
                    size                       small, main, large
Section             theme                      inherit, light, dark, brand
                    paddingTop, paddingBottom  none, even, xsmall–xlarge, navoverlap
Heading, Paragraph  variant                    inherit, display, h1–h6, xlarge, large, main, small, xsmall, eyebrow
ContentWrapper      variant                    stack, auto-width, columns, breakout, contain, sticky-content, sticky-visual, card
text-style-*        (utilities)                display, h1–h6, xlarge, large, main, small, xsmall, eyebrow
```

- Each name in the scanner's `COMPONENTS` tally is one Trix component; every
  value it lists becomes an option on it.
- When no Trix prop holds a value, add the option to the component and report
  it.
- The export keeps only `variant` per instance. Every other prop lives only in
  Webflow; read it over the MCP:

1. `list_components` maps each component id to its name and group.
2. `get_component_properties` maps each property id to its label, and gives
   the component's defaults.
3. `get_page_content`, group: `data_localization_tool`. It returns the
   `component-instance` nodes; their values are in `propertyOverrides`. Decode
   its ids with calls 1 and 2.

### Wrapper divs

- The signature: a div that wraps a single typography element and nothing
  else. Its rule sets `display: flex`, `width: 100%` and `align-items: inherit`,
  often with an inherited `text-align` and `justify-content` too.
- `.container` in Trix lays out as a flex column; its `align-items` is
  `var(--_alignment, start)`.
- `.section` sets `align-items: stretch` and doesn't read `--_alignment`.
  `.container`, `.button-wrapper`, the four `flex-*` utilities in
  `patterns.css`, `ContentWrapper`, `Col`, `Card` and `Eyebrow` do.
- Delete the wrapper element and its CSS rule together. An element the
  structure needs gets the class `display-contents`.
- The `_wrap` element left behind takes none of a `wrapper` rule's
  declarations.
- Hand-built sites: wrappers come across untouched in pass 1, and are resolved
  in pass 2.

### State held in variables (`u-` system)

Three mechanisms, none of which Trix needs:

- `--_trigger---on` / `--_trigger---off`: a 1/0 flag pair. Ancestor selectors
  flip it; descendants read it. Trix uses the real selector instead:
  `&:hover`, `&:focus-visible`; `:has()` covers a change inside.
- `--_state---true` / `--_state---false`: a flag standing in for a state. Trix
  tests the state itself: `.is-active`, `:checked`, `[aria-current]`,
  `[target="_blank"]`.
- The `--_responsive---*` flags sit on `:root`. Their tiers: `large`, `medium`,
  `small`, `xsmall`. Max-width queries switch them; arithmetic consumes them.
  Trix uses media queries.

The trigger CSS in the export:

- `[data-trigger]` sets `--_trigger---on: 0` and `--_trigger---off: 1`;
- `[data-trigger~="focus"]:is(:focus-visible, :has(:focus-visible))` sets on 1,
  off 0;
- within `@media (hover: hover)`, `[data-trigger~="hover"]:hover` sets on 1,
  off 0.

`data-trigger` holds `hover`, `focus` or both, tested with `~=`.

- Remove the flag, every `calc()` reading it, and every `data-trigger`
  attribute.
- Keep the selector on the element that carried `data-trigger`, and aim it at
  the descendant that changes. Hover rules go inside `@media (hover: hover)`.
- Done when `src/` and `public/` hold no `data-state`, `data-trigger` or
  Webflow `--_*` name: the state grep under
  [Before the second page](#before-the-second-page).

### Container queries

- The export's `@container` queries stay container queries, at the source's
  values, in the component they style. Each switches when its container's box
  does, which a media query can't reproduce. The element they query keeps its
  `container-type`.
- `webflow-scan-export.mjs` doesn't list them; find them with
  `grep -n "@container" public/css/site.webflow.css`.
- Turning one into a media query on the project breakpoints is a suggestion
  for the owner.
- A graphic sized in container units that scales whole goes to
  `/trix-scaling-graphic`.

### The `cc-` grid

`cc-` is a combo-class system with a 12-column `row` / `col-*` grid. `cc-`
works desktop-first, Trix mobile-first. Each breakpoint class needs
translating; copied as it is, it turns inside out.

- `cc-` gutters are inner padding on the columns; Trix gutters are the `Row`
  `gap`. So a Trix `Col` box is one half-gutter narrower per side than its
  `cc-` column, with the content where it was.
- A column's background or border moves onto an element inside `Col`.
- `Col` tiers (`Col.astro`): `xsmall` below 30rem; `small` from 30rem; `medium`
  from 48rem; `large`, `span`, `offset`, `order` from 62rem.
- Without tier props, `Col` works out the narrower widths from `span`.

| `cc-`                                            | Trix                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `row`                                            | `wrapper/Row`                                                                        |
| `col`                                            | `wrapper/Col`                                                                        |
| `col-N` (stacking on its own)                    | `span={N}`                                                                           |
| `col-lg-N`                                       | `large={N}`                                                                          |
| `col-md-N` (below 992)                           | `medium` (from 768)                                                                  |
| `col-sm-N` (below 768)                           | `small` (from 480)                                                                   |
| `col-xs-N` (below 480)                           | `xsmall` (from 0)                                                                    |
| `col-lg-offset-N`                                | `offset={N}`                                                                         |
| `row-justify-center` with a single column inside | `offset="center"`                                                                    |
| `col-lg-first` / `col-lg-last`                   | `order="first"` / `order="last"`                                                     |
| `col-lg-contain-left` / `col-lg-contain-right`   | `wrapper/ContentWrapper variant="breakout"`, plus `reverse` on the right             |
| `row-align-*`                                    | `Row` `align`                                                                        |
| `row-gap-0` / `row-gap-sm` / `row-gap-md`        | `Row` `gap` at the step matching the measured value (`variables.ts`)                 |
| `col-shrink`, `row-gap-button`                   | `wrapper/ButtonWrapper`                                                              |
| `data-animate="stagger-children"`                | the `animate` prop, placed where the attribute was (`Section`, `Row`, `Col`, `Grid`) |
| `spacer-component` (`cc-sm`, `cc-md`, `cc-lg`)   | `<Spacer size>` at the step matching its measured height                             |
| `u-border` divider                               | an `<hr>`; the container's gap gives its spacing                                     |

A gap or spacer that no step equals keeps its measured value, as
[Spacers](#spacers) says.

Overlay the grid (Shift+G, dev builds only) on live at 375, 768 and 1440px, and
report those three widths. Then this prints nothing:

```bash
grep -rnE 'class="([^"]* )?(row|col-|cc-|u-|spacer-component)' src/pages src/components src/layouts
```

### Spacers

- Every spacer becomes `<Spacer size>`, set to the step equal to its measured
  height at all widths. Where no step is equal, the measured height stays, set
  in the owning component's CSS (a px value with
  `/* kept from the source — why */` on its line), and the report lists it.
  Never the nearest step.
- Kinds: the `cc-` `spacer-component`; Client-First `spacer-small` to
  `spacer-huge`; an empty div spaced by its `padding-bottom`; Relume's spacer
  classes.
- `.trix/design.json` → `spacing` records each spacer's height, under the prop
  `spacer`.
- `Spacer` `size` takes a space step (`1`–`11`) or `xsmall`–`xlarge`.
- `u-section-spacer` is section padding: `Section` `paddingTop` and
  `paddingBottom`.

### Interactions (IX2)

IX2 ships compiled inside `webflow.js`, tied to `data-w-id`; there is no
extracting it. It is rebuilt, not moved, from what the live site shows.

| IX2                                   | In Trix                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| fade-ins on scroll, staggered reveals | the `animate` prop, with `--reveal-*` set to the measured timing and easing                |
| hover effects                         | CSS                                                                                        |
| any other scroll-triggered effect     | an `IntersectionObserver` inside the owning component                                      |
| timelines, scroll-scrubbed animation  | watch live, describe it in writing, get the owner's confirmation of the values, then build |

The four `--reveal-*` tokens: `--reveal-duration`, `--reveal-ease`,
`--reveal-distance`, `--reveal-stagger`.

### Libraries

- Rebuild the behaviour; never install the library (`TRIX.md` → Behaviour: our
  own code).
- `inventory.ts` records the script URLs of each page and names GSAP, Swiper,
  Lenis and jQuery.
- The scanner's `LIBRARIES` section looks for these names in a script's `src`
  and in inline script text:

  ```text
  jquery  lottie  barba  splide  lenis  three.min  threejs  gsap  swiper
  ```

- Each library gets one line in the plan.
- Before rebuilding, watch live: easing, looping, snapping, speed, and the
  response to swipe and scroll. Reproduce what you observed.

| Library                                           | Rebuilt as                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Swiper, Splide, Slick                             | `interactive/Slider` with props matching the source; add any variant it lacks              |
| GSAP + ScrollTrigger, pinning                     | `position: sticky`                                                                         |
| GSAP + ScrollTrigger, scroll effects              | `animation-timeline: view()` or `scroll()`, inside `@supports`                             |
| GSAP + ScrollTrigger, timelines                   | `element.animate`, called from the component script                                        |
| jQuery                                            | logic kept, rewritten in TypeScript: `$()` → `querySelector`, `.on()` → `addEventListener` |
| jQuery `.animate()`                               | CSS transitions                                                                            |
| Lenis, Locomotive                                 | the smoothing rebuilt in the layout's script; native scrolling is a suggestion             |
| Lenis, Locomotive, anchor jumps                   | `scroll-behavior: smooth`                                                                  |
| Finsweet Attributes                               | [their own table](#finsweet-attributes)                                                    |
| Three.js scenes; Lottie files the design supplies | the owner decides                                                                          |

- Record an approved exception in two places: `trix.allow` in `package.json`,
  whose value is the reason; and `PROJECT.md` → Decisions.
- `npm run check` fails on a `<script src>` from another host, and on an import
  `trix.allow` does not list.

### Finsweet Attributes

All Finsweet attributes begin `fs-`, and `npm run check` fails on any `fs-`
attribute in `src/`.

| Family (attributes)                                                            | Rebuilt as                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMS Filter, Sort, Load (`fs-cmsfilter`, `fs-cmssort`, `fs-cmsload`, `fs-list`) | `interactive/Filter`, over `FilterItem`s built at build time (`fields` prop)                                                                                                                                                                                                 |
| — each filter, search box, range or sort control                               | one `FilterField`                                                                                                                                                                                                                                                            |
| — load-more, infinite, numbered pages                                          | `Filter` `paging`: `more`, `infinite`, `pages`                                                                                                                                                                                                                               |
| — a list too big for `paging`                                                  | category pages made with Astro's `paginate()`                                                                                                                                                                                                                                |
| CMS Nest, Combine (`fs-cmsnest`, `fs-cmscombine`)                              | `reference()` links between collections, resolved in the build with `getCollection`                                                                                                                                                                                          |
| CMS Slider, CMS Tabs                                                           | `interactive/Slider`, `interactive/Tabs`, fed by `getCollection`                                                                                                                                                                                                             |
| Tabs, Modal, Accordion                                                         | `interactive/Tabs`, `interactive/Modal`, `interactive/Accordion`                                                                                                                                                                                                             |
| Table of contents (`fs-toc`)                                                   | a heading list built from `render()`                                                                                                                                                                                                                                         |
| Custom select (`fs-selectcustom`)                                              | `form/Select`, a native select with styling                                                                                                                                                                                                                                  |
| Form helpers (`fs-formsubmit`, `fs-inputcounter`)                              | `form/Form`; native `maxlength` and `required`; a component script for the rest                                                                                                                                                                                              |
| Copy to clipboard (`fs-copyclip`)                                              | a component script calling `navigator.clipboard.writeText`, showing the source's success state                                                                                                                                                                               |
| Number count (`fs-numbercount`)                                                | `interactive/Counter`: `prefix` and `suffix`; `format` for the source's separators; `fs-numbercount-duration`, a bare number of ms, as `--count-duration: <n>ms` on the `Counter`; a source with none gets `1000ms`, Finsweet's default, not Trix's 1600ms; capped at 5000ms |
| Social share (`fs-socialshare`)                                                | a plain link per network, to its share URL                                                                                                                                                                                                                                   |
| Cookie consent (`fs-cc`)                                                       | `/trix-consent`, rebuilding the source's banner and its choices                                                                                                                                                                                                              |

- Match the source's empty state, item counts, operators, tags and field
  matching.
- `Filter` is documented on the docs site at Components → Filter
  (`site/src/content/docs/components/filter.mdx`).

### Embeds and scripts

- Move each embed into the component it acts on; a page never gets one.
- A YouTube iframe stays an iframe, as the source has it. `<Video youtube>`
  replaces it only on the owner's yes.
- For `u-embed-css` and `u-embed-js`, delete the wrapper div and put the code in
  the target component.
- The site's own scripts are relocated with their logic unchanged. An embed
  script starts with `mount` (`src/utils/mount.ts`). A site-wide script goes in
  the layout.
- jQuery calls become platform APIs; loaded libraries are rebuilt
  ([Libraries](#libraries)).
- Analytics, chat and other third-party services run as they did on the
  source, with a consent banner only where it had one (`SKILL.md` → Phase 6).
- Once the last page's pass 2 has rebuilt every widget, delete `webflow.js`
  and its `<script>` line, together with jQuery's line, the `data-wf-`
  attributes and jQuery's `trix.allow` entry. Capture `after` and run
  `compare`: it exits 0.
- Replacing a piece of markup and deleting its CSS happen as one step.

## Pass 3: routes, forms and data connected

### Collections and templates

| Binding found in            | Certain? | Where to read it                                                                      |
| --------------------------- | -------- | ------------------------------------------------------------------------------------- |
| a collection CSV            | yes      | the collection ID, in the file name and in the `Collection ID` column                 |
| a template page             | yes      | `detail_<slug>.html` holds the collection slug; confirm it with `get_collection_list` |
| a collection list on a page | no       | not in the export; see below                                                          |

For a list on a page:

- Method A: take the fields of its `w-dyn-item`s; match them against
  `get_collection_details` for each candidate.
- Method B: `query_elements`, from `data_element_tool`; then `get_attributes`,
  set to `with_resolved_bindings: false`.
- Two candidates that both fit: the owner chooses.

Then:

- Each template becomes one dynamic route, with `getStaticPaths` returning
  every item. Item URLs do not change.
- A CMS list inside the nav or footer is bound once, in the layout.
- Collection-list counts per page: they include the lists in the nav and
  footer.

### List filters and sorts

- Read each list's filter and sort from the element tree over the MCP
  (`data_element_tool`).
- Write every list's filter and sort into `PROJECT.md` → Migration → List
  filters and sorts.
- Test every filtered list against live.

### Where the content lives

- Settle it before converting; the editors are the deciding factor.
- The three homes are Astro content collections, a headless CMS, or Webflow
  kept as the backend. All three begin with a `/trix-cms` import.
- For a headless CMS that is new to the client, carry on in
  `.agents/skills/trix-cms/references/headless-cms.md`. It covers: the content
  freeze; rich-text conversion; IDs from Webflow's; the model review; the asset
  upload.
- Each choice goes into `PROJECT.md` → Decisions once made: the CMS; the forms;
  search.

### Forms

- Rebuild each form on `form/Form` (`action`, `successMessage`,
  `errorMessage`) with the fields the scanner's `FORMS` section lists, and give
  it a success state and an error state.
- Keep `send` at its default: the export posts FormData. `send="json"` only on
  the owner's yes.
- `src/components/form/` has no honeypot field.
- Once the form is built, ask the owner where its entries go. Trix recommends
  a Cloudflare Worker that receives them and Cloudflare Email Service to
  forward them; the client's existing CRM, or any other service, is theirs to
  choose.

### Redirects and cutover

| Item                | Rule                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| The redirect map    | one map: Webflow's CSV as it is, plus every redirect this migration adds; the two sets cross-checked, each chain one hop |
| Hosting             | the owner's choice; Trix recommends Cloudflare Workers, and form email through Cloudflare Email Service                  |
| Domain, DNS and SSL | moved over once the redirects are in place                                                                               |
| The Webflow site    | kept up until the new site responds                                                                                      |

## Before the second page

All of these hold for the pilot before another page begins:

1. `compare-pages.mjs` exits 0, so content parity is exact.
2. The desktop and mobile screenshots lie over live and match.
3. Each section is a component; so is each heading, button and eyebrow. No div
   keeps a Webflow class, other than a `u-` class the report lists with its
   reason.
4. The owner has reviewed the pilot, and every change they asked for is made.
5. The greps below print what their comments say.

```bash
# prints nothing
grep -rn navbar_wrapper src/pages
# Webflow prefixes (w-, data-wf-*, data-w-id) and webflow.js: prints nothing but the layout's webflow.js and data-wf- lines
grep -rnIE --exclude='*webflow.css' --exclude=webflow.js '\bw-[a-z]|data-wf-|data-w-id|webflow\.js' src/components src/layouts src/pages src/styles public/
# Webflow component markup: prints nothing
grep -rnE "u-(section|heading|text|eyebrow|button-wrapper|content-wrapper|rich-text|svg)|button_main_wrap|clickable_" src/components src/pages
# the u- prefix: prints nothing, or only classes the report lists with a reason
grep -rnE '\bu-[a-z]' src/pages src/components
# the state grep: prints only Trix's own data-state lines
grep -rnI --exclude='*webflow.css' --exclude=webflow.js -e "data-state" -e "data-trigger" -e "--_responsive" -e "--_spacing---" -e "--_state" -e "--_theme---" -e "--_trigger" src/ public/
```

The excludes skip `webflow.css`, `site.webflow.css` and `webflow.js`, which
pages after the pilot still load in pass 1. The copies under
[Finishing checks](#finishing-checks) have no excludes.

The state grep's own lines are the `data-state` ones in `form/Form.astro` and
`interactive/Marquee.astro`. Any other hit is a selector or variable copied
across.

## Finishing checks

Run these once the last page is signed off and pass 3 is done.

The three stylesheets in `public/css/` sit outside every cascade layer, so
whatever they still hold outranks all of Trix, utilities included, and
`npm run check` never reads them. None of them stays. Each step below removes
one the same way: capture `before` with `visual-check.mjs` while the file
still loads, delete it and its `<link>`, capture `after`, and run `compare`.
For each view that moves, write the value the page relied on into its token in
`tokens.css`, or into `src/styles/base.css` with its lengths as tokens, and
capture `after` again until `compare` exits 0. Never raise a selector's
specificity to win: inside the layers, the rule that wins is the one in the
right layer.

1. Remove `webflow.css`. Every rule it held is either for a `w-` class, now
   gone, or now set in Trix's base styles. The file never comes back: the
   prefix grep below forbids it.
2. Remove `normalize.css`. Trix's base styles do its job; a view that moves
   needs one value from it, not the file.
3. Remove `site.webflow.css`. First, its `split-css` overview shows no groups:
   the first line counts `0 component groups`, and no row follows the `GROUP`
   header, so every component's rules have moved. What is left is site-wide:
   element rules, `:root` variables and the like. After the `before` capture,
   cut each one into Trix: a value into its token, a rule on an element into
   `src/styles/base.css` with its selector aimed at the Trix markup, a rule
   only one component uses into that component. Then delete the file, its
   `<link>` and the empty `public/css/`, and capture `after`. A rule that won
   outside the layers can lose inside them, to Trix's text styles or base
   rules; `compare` shows where, and the fix is the token those rules read.

Each grep below must print what its comment says:

```bash
# Webflow prefixes (w-, data-wf-*, data-w-id) and webflow.js: prints nothing
grep -rnIE '\bw-[a-z]|data-wf-|data-w-id|webflow\.js' src/components src/layouts src/pages src/styles public/
# Webflow component markup: prints nothing
grep -rnE "u-(section|heading|text|eyebrow|button-wrapper|content-wrapper|rich-text|svg)|button_main_wrap|clickable_" src/components src/pages
# the u- prefix: prints nothing, or only classes the report lists with a reason
grep -rnE '\bu-[a-z]' src/pages src/components
# Webflow variable names and state: prints only Trix's own data-state lines
grep -rnI -e "data-state" -e "data-trigger" -e "--_responsive" -e "--_spacing---" -e "--_state" -e "--_theme---" -e "--_trigger" src/ public/
# paths into the export's images/ folder: prints nothing
grep -rnIE "([\"'(=, ]|&quot;)(\.\./|/)*images/" src/ public/
# the folder itself: prints gone
test -d public/images || echo gone
# jQuery: its tag and its trix.allow entry: prints nothing
grep -rnIi "jquery" src/ public/ package.json
# assets still on Webflow's CDN: prints nothing
grep -rnI "cdn.prod.website-files.com" src/ public/
# the export's stylesheets and their folder: prints gone
test -d public/css || echo gone
# a stylesheet linked outside the layers: prints nothing
grep -rnI 'rel="stylesheet"' src/layouts src/pages src/components
```

Then:

1. `compare-pages.mjs` exits 0 on every route.
2. `npm run check` passes: no `fs-` attribute, no `<script src>` from another
   host, no import outside `trix.allow`, no media query off the tokens.

All of the site's CSS is now in Trix's layers. What stays global is only a
site-wide script in the layout, if the site has one.

## The report

Any format, so long as it answers each record.

| Record                | What to give                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| Bindings              | the collection lists bound by method A or B, and the collection chosen for each                                |
| `cc-` grid            | 375, 768 and 1440px, the widths the grid overlay was checked at                                                |
| Collections           | per collection, where its items now live                                                                       |
| Filters               | per filtered list, the outcome of its test against live                                                        |
| Forms                 | per form, the provider receiving its entries                                                                   |
| Interactions          | every element `INTERACTIONS` counted, its Trix replacement, or "not rebuilt" with the owner's agreement        |
| Libraries             | every library `LIBRARIES` found, its replacement or its `trix.allow` entry                                     |
| Mapped components     | per component, where each prop value came from: the export or `get_page_content`                               |
| Open items            | what is still open, and what was ruled out of scope                                                            |
| Pages                 | the list of finished pages                                                                                     |
| Parity                | per page, the `compare-pages.mjs` exit code and any `MISS` rows                                                |
| Props without a match | component, prop, and the option added                                                                          |
| Redirects             | the redirect map, every row                                                                                    |
| `site.webflow.css`    | the components built from its groups, and where each shared and site-wide rule went                            |
| Styles                | the number of classes kept as classes, the number turned into utilities, the lines cut from `site.webflow.css` |
| Variables             | three counts from `.trix/variable-map.md`: new tokens, variables carried over, variables with no match         |
| Webflow pieces        | path and line of each, and why it stays                                                                        |

## Decisions for the owner

Besides the two [stops](#stop-until-the-owner-answers):

| When                                                  | Ask or tell                                                 |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| the pilot is ready                                    | ask for a review                                            |
| a `no match` class has no token or rule to fit        | ask for a decision                                          |
| a list fits two collections                           | ask which one                                               |
| a list's filters cannot be read from the element tree | arrange a Designer session with the client                  |
| content needs a home                                  | ask: collections, a headless CMS, or Webflow as the backend |
| a form is built                                       | ask where its entries go                                    |
| a Three.js scene or a supplied Lottie file            | ask for approval                                            |
| a timeline animation is written up                    | ask them to confirm the values                              |
| an option is added to a component                     | tell them, in the report                                    |
| Trix would do something differently from the source   | list it as a suggestion, as `SKILL.md` says                 |

## `PROJECT.md` entries

| Entry                               | Holds                                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| Sources                             | the five sources, each recorded on arrival; first, the disk paths of the export and the CSVs |
| Platform IDs                        | site ID and page IDs                                                                         |
| Choices                             | each setting in `src/consts.ts`: kept from the source, or the owner's answer                 |
| Decisions                           | library exceptions; what was chosen for CMS, forms and search; each suggestion's answer      |
| Still open                          | each suggestion not yet answered                                                             |
| Migration → List filters and sorts  | every list's filter and sort                                                                 |
| the plan for an unsupported feature | what was agreed                                                                              |

## Tools

### `webflow-scan-export.mjs`

```bash
node .agents/skills/trix-migrate/scripts/webflow-scan-export.mjs <export-dir> [--json]
```

- Input: the unzipped export. It reads every `.html` file, recursively, and
  changes nothing. It prints a text report, or the inventory as JSON with
  `--json`.
- Exit 1: no argument, an unreadable folder, or no `.html` file.
- Header: the page count; the site ID from `data-wf-site`, or a pointer to
  `list_sites`.
- Sections, in this order. Each label except `OTHER data-wf-* MARKERS` is
  followed by a spaced em dash and a gloss.

| Section                   | Lists                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `PAGES`                   | each route, its file name, its `data-wf-page` id                                            |
| `WIDGETS`                 | widget classes, each with the Trix target below                                             |
| `COLLECTION LISTS`        | per page: `w-dyn-list` count, rendered `w-dyn-item` count, whether `w-dyn-empty` is present |
| `FORMS`                   | each form: page, name, method, and its fields, `*` marking a required one                   |
| `INTERACTIONS`            | the `data-w-id` count per page                                                              |
| `BREAKPOINTS`             | a row per query, `@media (width >= Nrem)`, with its px equivalent and rule count            |
| `SITE CHROME`             | top-level body blocks on at least max(2, half the pages), over 200 characters               |
| `COLLECTION TEMPLATES`    | `detail_<slug>.html` → the route `/<slug>/[slug]`                                           |
| `COMPONENTS`              | a tally per component, prop and value of `data-wf--<name>--<prop>="<value>"`                |
| `U- UTILITY SYSTEM`       | the distinct `u-*` classes, their total uses, the 8 commonest; attribute tallies            |
| `LIBRARIES`               | the libraries matched ([Libraries](#libraries))                                             |
| `OTHER data-wf-* MARKERS` | each other `data-wf-*` attribute, with its count of distinct values                         |
| `EMBEDS`                  | the `w-embed` count per page                                                                |
| `THIRD-PARTY SCRIPTS`     | each `<script src>` with a scheme or a leading `//`, with counts                            |

- `BREAKPOINTS` reads `@media` preludes in the HTML only. Stylesheet files are
  never read, nor is `@container`, so list the stylesheet's own queries with
  `grep -nE "@(media|container)" <css-file>`: each is kept
  ([Breakpoints](#breakpoints), [Container queries](#container-queries)). It
  takes the `max-width:` and `width <` forms: a px `max-width` gains 1px; an em
  or rem one prints unadjusted. `max-width: 479px` comes out as `30rem` /
  480px.
- `SITE CHROME` has the columns `BLOCK`, `PAGES`, `SIZE`, `VERSIONS`. A version
  reads `identical` or `N — differs per page`. A block over 80% of its level
  and over 4000 characters is stepped into, twice at most, and labelled
  `(wrapper)`.
- `COMPONENTS` also counts `w-variant-*` classes. Those carry ids only;
  `list_components` resolves them.
- `U- UTILITY SYSTEM` tallies these attributes:

  ```text
  data-xsmall-columns  data-small-columns  data-medium-columns  data-large-columns
  data-number  data-code-move  data-hide-from  data-button  data-trigger
  ```

`WIDGETS` matches a class equal to a widget's name, or starting with
`<widget>-`:

| Widget class               | Target the scanner prints                                         |
| -------------------------- | ----------------------------------------------------------------- |
| `w-slider`                 | `interactive/Slider.astro`                                        |
| `w-tabs`                   | `interactive/Tabs.astro`                                          |
| `w-dropdown`               | `interactive/Dropdown.astro`                                      |
| `w-nav`                    | `global/Nav.astro`                                                |
| `w-form`                   | `form/Form.astro`                                                 |
| `w-richtext`               | `typography/RichText.astro`                                       |
| `w-lightbox`               | `media/Img.astro lightbox; a set that steps: rebuild it on Modal` |
| `w-commerce`, `w-checkout` | `— ecommerce, with no Trix equivalent: scope it before migrating` |

A single-picture `w-lightbox` becomes `<Img lightbox>`, with `caption` where
the source shows one. A grouped one, stepping through a set, stays: rebuild it
on `interactive/Modal` with a `Slider` inside, opening the same images the same
way. Dropping either takes the owner's yes.

### `split-css.mjs`

```bash
node .agents/skills/trix-migrate/scripts/split-css.mjs <css-file>                    # overview
node .agents/skills/trix-migrate/scripts/split-css.mjs <css-file> --prefix <group>   # one group
```

- A group is a class stem: the text before the first `_`, or failing that the
  first `-`, lower-cased. `w-`, `u-` and `is-` classes never name a group.
- The overview's first line gives the rule count, the component groups, the
  element-only rules, and the number of `u-` class uses. A rule holding a `u-`
  class joins no group; the 6 commonest utilities are named.
- Then comes a table headed `GROUP`, `RULES`, `CLASSES`, `SHARED SELECTORS`,
  its rows sorted by rule count. `SHARED SELECTORS` counts the rules whose
  selector reaches into more than one group.
- A `LIBRARY CSS` section holds library groups apart:
  `swiper`, `lenis`, `gsap`; also `splide`, `lottie`, `plyr`, `fslightbox`.
- The overview gives counts only. It names no single rule, and `@font-face`
  never appears in it.
- `--prefix` prints the rules of one group, each still inside its at-rule
  (`@media` and so on). The output pastes straight into a component's
  `<style>`. Own rules come first; after them, rules that also reach other
  groups, with those groups named.
- `--prefix <group>` also takes a `u-` class whose stem, read after `u-`, is
  that group.
- Exit 1: no file argument, an unreadable file, or a `--prefix` that matches
  nothing.

### `compare-pages.mjs`

```bash
node .agents/skills/trix-migrate/scripts/compare-pages.mjs --live <url> --local <url> [--shots]
```

- Both sides are counted for headings, links, images and form fields, and each
  pair must be equal. Word counts must be under 10% apart.
- Under `PARITY OF CONTENT, LIVE AGAINST LOCAL` come five rows, each marked
  `ok` or `MISS`:

  ```text
  headings  links  images  form fields  word count
  ```

- Sections after it list the missing items: headings, links, image alt text
  and form fields. Headings that only the rebuild has get a section too.
- Exit 0 when every check passes. Exit 1 on a parity problem, a missing flag,
  or a page answering with anything but 2xx. Each missing item counts as a
  parity problem.
- `--shots` saves `live--desktop.png`, `live--mobile.png`, `local--desktop.png`
  and `local--mobile.png` in `.trix/compare/<slug>/`, desktop at 1440px and
  mobile at 390px. `<slug>` is the local URL's path with `/` turned to `-`, or
  `index` for the root. Screenshots need Chrome, Chromium or Edge.
- It assumes nothing about Webflow and serves any platform.

### `visual-check.mjs`

- Captures every static route in `src/pages`, skipping `[…]` routes and
  `404.astro`, at widths 1440 and 390px and a height of 3200px.
- Needs the dev server up, at the address `npx astro dev status` gives
  (`http://localhost:4321` when it gives none); `TRIX_BASE` overrides it.
- A pixel has changed when one channel moves by more than 8; a view has changed
  when over 0.1% of its pixels have.
- Rows read `unchanged`, `CHANGED` or `MISSING AFTER`. Exit 1 when any view
  differs or a capture fails. `capture` without a label means `before`.
- Output goes to `.trix-upgrade/before/`, `.trix-upgrade/after/` and
  `.trix-upgrade/diff/`.
- `source` is the migration's own check: it photographs the old site and the
  Trix build at every width (390, 1440 and each breakpoint in `tokens.css`, or
  `--widths`), for each page in `--pages` or `.trix/inventory.json`, pairing it
  with its redirect target from `--redirects` (default `public/_redirects`) or
  else the same path. The source is `--old <url>` or `--old-dir <dir>`, the
  Trix side `--new <url>`, `--new-dir dist` or the dev server.
- The score is the share of pixels that differ by more than `--tolerance`
  (24). It ranks the pages and gates nothing; `--max-diff <percent>` opts in
  to a limit. Exit 1 only when a page could not be taken, has no Trix
  counterpart (`missing`) or is `over`. `--dry-run` prints the pairs and
  widths and does nothing else.
- Video, iframe, canvas, embed and object are masked on both sides. Live
  content (a feed, an ad, a date) goes in `.trix/visual.json`, by source path
  (`"*"` for all), with each reason in `PROJECT.md` → Decisions:
  `{ "*": { "source": [".ad"], "trix": [] } }`. A selector that matches nothing
  is listed in its row.
- The source shots are kept in `.trix/visual/source/`, each with a `.json`
  holding its mask rectangles, so a run without `--old` still works and still
  leaves the masked areas out. Change the source masks and the row fails until
  `--refresh` retakes the shot (which needs the old site). `--block a.com`
  aborts requests to those hosts on the source side.

### What each tool writes

| Tool                                                    | Writes                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `webflow-scan-export.mjs`                               | stdout only                                                                      |
| `split-css.mjs`                                         | stdout only                                                                      |
| `compare-pages.mjs`                                     | with `--shots`, 4 PNGs in `.trix/compare/<slug>/`; otherwise stdout only         |
| `scripts/measure/inventory.ts`                          | `.trix/inventory.json`                                                           |
| `scripts/measure/classes.ts`                            | `.trix/class-map.json`, `.trix/class-map.md`                                     |
| `scripts/measure/variables.ts`                          | `.trix/variable-map.json`, `.trix/variable-map.md`, `.trix/rename-variables.sed` |
| `scripts/measure/design.ts`, run by `/trix-style-guide` | `.trix/design.json`, `.trix/design.md`                                           |
| `.agents/skills/trix-upgrade/visual-check.mjs`          | captures and diffs in `.trix-upgrade/`                                           |
| `.agents/skills/trix-upgrade/visual-check.mjs source`   | `.trix/visual/`: source, Trix and diff shots, `report.html`, `report.json`       |

No tool writes to `src/`. The only change there from a tool's output is the
`sed` you run.
