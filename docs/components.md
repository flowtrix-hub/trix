# Components

Every component in Trix, for designers and developers alike. Figma variants
use the same names as the props here. Live examples of all of them are on the
`/components` page; prop types and descriptions show in the editor.

Every component takes `render` (set `false` to output nothing) and passes
other attributes to its root element. `class` accepts utility classes only.

Components with a script work under Astro's `<ClientRouter />` (view
transitions): each sets itself up on every page the router brings in, and
cleans up after the page it leaves. Astro's Content Security Policy (`CSP` in
`src/consts.ts`) doesn't support the router.

## Layout

| Component                     | Use it for                                                                                  | Variants and key props                                                                                                                                                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Wrapper/Section`             | every full-width band of a page; owns padding, theme and the centered container             | `theme` (inherit, light, dark, brand) · `paddingTop` / `paddingBottom` (none, even, xsmall–xlarge, navoverlap) · `gap` (0, 1–12, xsmall–xlarge) · `align` · `fullHeight` · `background` slot (by hand: `.section_background`)                                                                     |
| `Wrapper/Row` + `Wrapper/Col` | any layout drawn on the 12-column grid — `8 + 4`, `6` + `5 offset 1`, a centered `8`        | Row: `gap`, `rowGap` (0, 1–12; default the site gutter) · `align` · `animate`. Col: `span` 1–12 (desktop; tablet and mobile stack automatically) · `xsmall` / `small` / `medium` / `large` (exact spans, win over `span`) · `offset` (0–11, center) · `order` (first, last) · `align` · `animate` |
| `Wrapper/ContentWrapper`      | a block of eyebrow, heading, text and buttons, alone or beside media                        | `variant`: stack, auto-width, columns, breakout, contain, sticky-content, sticky-visual, card · `reverse` · `centered` · `distribute` · `column2` slot                                                                                                                                            |
| `Wrapper/SectionHeader`       | the header at the top of a section: a title block with its action beside it, or centred     | `align`: split (the action beside the title from 48rem), centered (one centred column from 48rem) · holds layout only: the section passes its copy into the children                                                                                                                              |
| `Wrapper/Grid`                | repeating, equal-width items: cards, logos, team                                            | `xsmall`–`large` column counts per tier; or `variant` autofit / autofill, sized by `minColumnWidth` and `maxColumnCount` · `animate` · children may use `span-*` classes                                                                                                                          |
| `Global/Breadcrumbs`          | the trail from the home page to this one; `breadcrumbTrail()` gives its BreadcrumbList      | `items` (label, href; the last item is this page)                                                                                                                                                                                                                                                 |
| `Global/NavBanner`            | a one-line announcement above the nav, in the brand theme; before `<Nav />` in `BaseLayout` | `href` (omit for plain text)                                                                                                                                                                                                                                                                      |
| `Wrapper/Spacer`              | one spot that needs more (or less) space than the container's gap                           | `size` (1–11, xsmall–xlarge): in a Section the blocks either side end up exactly this far apart; in a Col it adds this much                                                                                                                                                                       |
| `Wrapper/ButtonWrapper`       | a row of buttons                                                                            | `marginTop` (default, 0, 1–11, auto)                                                                                                                                                                                                                                                              |

`Section`, `Row`, `Col` and `Grid` take `animate`: their children fade up
one after another the first time they scroll into view. Timing is the
`--reveal-*` tokens; visitors who prefer reduced motion, print, and browsers
without JavaScript see the content immediately.

`Utility/GridOverlay` draws the layout grid over the page — **Shift+G**, or a
`data-grid-overlay-toggle` button. `BaseLayout` includes it in development, or
anywhere with `gridOverlay`.

`Utility/JsonLd` renders structured data from `@/utils/schema.ts`
(`organization`, `website`, `breadcrumbTrail`, `breadcrumbList`, `article`,
`faqPage`, `localBusiness`, `product`); pages pass it as `BaseLayout`'s
`schema` prop, which puts it in the head.

## Typography

| Component              | Use it for                  | Variants and key props                                                                                |
| ---------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Typography/Heading`   | headings                    | `tag` (h1–h6, the level) · `variant` (any text style; defaults to the tag) · `maxWidth` in characters |
| `Typography/Paragraph` | body text                   | `tag` (p, span, div) · `variant` (any text style) · `maxWidth`                                        |
| `Typography/Eyebrow`   | the label above a heading   | `variant`: default (with marker), tag                                                                 |
| `Typography/Badge`     | a state: live, ready, draft | `tone`: green, quiet, amber · `size`: main, small · `live` (a dot before the text)                    |
| `Typography/Tag`       | a feature or step label     | `tone`: green, neutral · `tag` (span, li)                                                             |
| `Typography/RichText`  | CMS and long-form content   | `variant` (base text style)                                                                           |

## Actions and items

| Component   | Use it for              | Variants and key props                                                                                                                                                  |
| ----------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`    | links and buttons       | `variant`: main, link, arrow, play, close · `emphasis`: primary, secondary · `element`: button, link (with `href`) · `size`: small, main, large · `direction` for arrow |
| `Item/Card` | a repeated content item | `variant`: default, cover, stacked · `theme` (inherit, a theme, invert) · `image` · `eyebrow`, `heading` and `text` slots for markup                                    |

## Media

| Component       | Use it for                                 | Variants and key props                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Media/Img`     | every image (optimised, responsive srcset) | `variant`: full-width, constrained, densities · `width` / `height` · `transparent`; loading: `loading`, `fetchPriority` · `lightbox` (with `caption`, `closeLabel`)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `Media/Video`   | video                                      | `variant`: 2-1, 16-9, 3-2, 5-4 (landscape) · 1-1 (square) · 4-5, 2-3 (portrait) · custom, sized by `ratio` · auto, given `width` and `height` · `autoplay`: the file waits until it is in view to load and play · `pauseButton` (defaults on with `autoplay`; looping and background videos keep it, for WCAG 2.2.2) · `pausePosition` (top-left, top, top-right, left, center, right, bottom-left, bottom, bottom-right) · `loading` (`lazy` by default) · a `<track>` child for captions · `desktopOnly` · `youtube`: an id or address, with `poster`, `title`, `playLabel`; loads nothing until pressed |
| `Media/Icon`    | icons                                      | `name` (a Phosphor icon) + `weight` (thin, light, regular, bold, fill, duotone), or `src` (an imported SVG) · `variant`: small, medium, large, full-width                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Media/Overlay` | a tint over media                          | `variant`: solid, gradient                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Interactive

| Component                                 | Use it for               | Variants and key props                                                                                                                                                                            |
| ----------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Interactive/Accordion` + `AccordionItem` | FAQs, expandable details | native `<details>` · `single` (one open at a time, off by default)                                                                                                                                |
| `Interactive/Tabs` + `TabLink`            | switching between panels | `variant`: horizontal, side · `label` (names the tab list)                                                                                                                                        |
| `Interactive/Slider`                      | carousels                | `variant`: bleed, crop-start, contained · slides per breakpoint · `loop` (on by default) · `playback`: manual, auto (pause button) · `controls`: bottom, top (beside a `header` slot) · `markers` |
| `Interactive/Modal`                       | dialogs                  | `variant`: small, side-panel, full-screen, lightbox · native `<dialog>` · `openOnLoad`, `cooldownDays`                                                                                            |
| `Interactive/Dropdown`                    | menus                    | a button and a popover · `variant`: default, menu, mega                                                                                                                                           |
| `Interactive/Marquee`                     | logo strips, tickers     | `direction`: forwards, backwards · `pauseOnHover` · logos as `Img`, linked or not                                                                                                                 |
| `Interactive/Counter`                     | stats that count up      | `prefix` · `suffix` · `locale` · `format` (`Intl.NumberFormat`)                                                                                                                                   |
| `Interactive/Compare`                     | before/after, two views  | `before` and `after` slots · `start` · native range input                                                                                                                                         |
| `Interactive/ThemeToggle`                 | light/dark switch        | renders only when `COLOR_MODE` is `auto`; back to the system's mode forgets the choice                                                                                                            |

## Forms

| Component                     | Use it for                                       | Variants and key props                                            |
| ----------------------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| `Form/Form`                   | a form with its status messages                  | provider-agnostic `action` · `send`: formdata, json               |
| `Form/Fieldset`               | grouped fields                                   | `variant`: stack, columns, thirds, inline                         |
| `Form/Input`                  | text inputs with the right type and autocomplete | `variant`: text, first-name, last-name, email, phone, … · `error` |
| `Form/Textarea`, `Form/Range` | long text, sliders                               |                                                                   |
| `Form/Select`                 | selects                                          | `variant`: list, month, day, year, state                          |
| `Form/Choice`                 | checkboxes and radios                            | `variant`: default, toggle (a switch), chip                       |

## Global

| Component                      | Use it for                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Global/Nav`, `Global/NavLink` | the site navigation — the project's own, in the layout; `links`, `cta` and `menuLabel` are its text · `fill`: solid, scroll · `theme` |
| `Global/Footer`                | the site footer — the project's own, in the layout; `links`, `legal`, `copyright`, `consentLabel` are its text                        |
| `Global/SkipLink`              | the skip-to-content link                                                                                                              |
| `Utility/BaseHead`             | `<head>`: SEO, social, fonts, icons, color mode                                                                                       |
| `Utility/FormattedDate`        | dates in the site's locale                                                                                                            |

## Building a new component

When the library cannot express a block, follow the acceptance lists in
[`TRIX.md`](../TRIX.md): a name that says its job (`HeroHome`, `PricingTable`),
root class ending in `_wrap`, CSS in its own `<style is:global>` inside
`@layer components`, variants as props, tokens only.
