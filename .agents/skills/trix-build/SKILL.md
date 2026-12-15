---
name: trix-build
description: >-
  Build and extend pages, sections, components and styles in a Trix project
  the way Trix intends. Use whenever writing markup or CSS here — adding a
  page or section, laying out columns, spacing things, styling, adding a
  variant, theme, token, breakpoint rule, animation or component script —
  and any behaviour (tabs, filters, sliders, counters), which Trix writes
  itself rather than with Finsweet, GSAP, Swiper or any other library.
  Trigger even when the request sounds like plain web work ("build a hero",
  "make this two columns on desktop", "add more space above this", "make it
  dark", "why is there a gap under this heading"): several of those decisions
  go against ordinary web instincts here, and guessing produces markup that
  renders fine but drifts out of the system.
---

# Building with Trix

The depth is in [`TRIX.md`](../../../TRIX.md) — tokens, breakpoints, layout
grid, fonts, SEO, custom components and the acceptance lists — and in
[`docs/components.md`](../../../docs/components.md) for every component's
props. Read the section you need before writing.

What follows are the places where **Trix disagrees with ordinary web
practice** — the ones where doing the normal thing works but is wrong here.

Two things come before them (`TRIX.md` → The owner's choices). The settings
in `src/consts.ts` are the owner's answers: build to them, and where one is
off, recommend it and ask rather than work around it. In a migration the
source wins: what it does stays as it was, and Trix's way is a suggestion to
the owner, made only on a yes.

Before a page is built, take inventory (`TRIX.md` → CMS-ready → Take inventory
before building a page): map each element of the design to a component or
variant that exists, and record only the misses as new, with their reasons, in
`PROJECT.md` → Decisions.

## Eleven places Trix diverges

**1. Compose from components; text is a component too.** Three levels per
section: `Section`; layout (`Grid`, `ContentWrapper` or `Row`/`Col`); content:
`Heading`, `Eyebrow`, `Paragraph`, `RichText`, `Badge`, `Tag`; `Img`, `Button`,
`ButtonWrapper`, `SectionHeader`. A plain `<div>` with classes is the exception.
`Heading`'s `tag` is the outline (`h2`), `variant` is the look (`"h1"`) — never
pick a level for its size. Data read across rows and down columns (a comparison,
pricing features, a timetable) is a `<table>`, with `<th scope="col">` and
`<th scope="row">` headers and `<td>` cells, never `div`s or a CSS grid, however
it is styled (`TRIX.md` → Building a page). Each band is a content block in
`src/components/content/`, written with its copy as props from the first line,
defaults from the design; the page writes only those, one after another
(`TRIX.md` → CMS-ready).

**2. Values come from tokens, never from the page.** No px, no hex, no
`clamp()`. A size that is not in the scale is a design question and, if
answered yes, a token in `tokens.css` — not a local value. `npm run check`
fails on px lengths and on `var()`s that point at nothing.

**3. The container's `gap` does the spacing.** In a `Section` each child
loses its own margins; `gap` sets the distance. Change
it for the section (`gap="6"`), or at one spot with `<Spacer size="10" />` —
the blocks either side end up exactly that far apart. Headings and text keep
their own rhythm margins; don't fight them with `margin-top: 0`.

**4. Layout is chosen by what the design is.** Blocks spanning columns
(`8 + 4`, `6` + `5 offset 1`, a centered `8`) → `Row` + `Col span`. Equal
repeated items → `Grid`. Standard text-beside-media → `ContentWrapper`.
Content-sized buttons → `ButtonWrapper`. Never fake columns with widths or
`calc()`. Shift+G shows the grid.

**5. Breakpoints change layout, never size.** Sizes are fluid already. A
media query is mobile-first and uses only the three breakpoint values —
`@media (width >= 30rem | 48rem | 62rem)` — written inside the selector it affects.
Components take `xsmall`–`large` props instead.

**6. Themes are classes; colors are roles.** `theme="dark"` on a `Section`
(or `.theme-*` on any element) switches every role at once. Components use
the role tokens — `--background`, `--text`, `--border`, `--button-*` — never
a palette swatch and never a selector that branches on the theme. A color
that differs per theme is a role in `themes.css`, in every theme block.

**7. Beyond content blocks, make a component of your own only for CSS or script
bound to one block.** Then: the root class ends in `_wrap`, children are
`family_role`, a variant adds one plain class to the root (`.cta_wrap.split`),
the CSS lives in that file's `<style is:global>` within `@layer components`,
props are typed with `render` first. Work through `TRIX.md` → Component
acceptance list.

**8. Utilities are the last layer, so they already win.** `!important`
means the rule is in the wrong layer. Past about four utilities on one
element, write a custom class instead — and don't mix the two for the same
property.

**9. Motion is built in.** Scroll-in reveals are the `animate` prop on
`Section`, `Row`, `Col` or `Grid` — not a hand-written observer. Hovers use
`--hover-duration` and `--hover-ease`. Movement (a slide, scale, rotation or
stagger) goes inside the rule's own `@media (prefers-reduced-motion:
no-preference)`; colour and opacity changes stay. There is no global reset.

**10. Media carry their accessibility.** `Img` (optimised; `alt` always,
`""` only for decoration). Its file goes in the page's own folder,
`src/assets/pages/<page>/images|graphics|logos/`, named for what it shows —
`shared/` once a second page uses it, never one folder for the whole site
(`TRIX.md` → Assets, which also says how to write the alt). An autoplaying
`Video` and a `Marquee` get a pause button while `PAUSE_BUTTONS` is `true`,
in the content or in `Section`'s `background` slot (`pausePosition` moves
it); then only a clip of five seconds or less that doesn't loop drops it
(`TRIX.md` → Building a page). While it is `false`, add none. Icons:
`<Icon name>` draws from Phosphor only while `PHOSPHOR_ICONS` is `true`;
otherwise the site's own SVG files in `src/assets/icons/` go through
`<Icon src>`, and in a migration the source's icons stay. A YouTube video is
`<Video youtube>` with a poster from `src/assets`, and loads nothing until
pressed; in a migration the source's iframe stays unless the owner says yes. A
picture that opens larger is `<Img lightbox>`, on a line of its own and only on
the owner's yes.

**11. Behaviour is our own code, never a library.** No Finsweet, jQuery,
Swiper, GSAP, Lenis or any other UI script. A tab, filter, slider, reveal or
counter is HTML first, then CSS, then the build (filters and pagination in
Astro), and only then the component's own `<script>` with `mount` — keyboard
and screen reader ready, state in the URL, working without JavaScript. Ask
before allowing a package; `npm run check` fails on one that isn't in
`package.json` → `trix.allow` (`TRIX.md` → Behaviour: our own code). A list
visitors filter, search, sort or page is `Interactive/Filter`, never a script
of its own. A number that counts up is `Interactive/Counter`, never a script of
its own.

## Finishing

```bash
npm run check   # tokens in sync, conventions, types — 0 errors
npm run build
npm run seo     # what search engines read, page by page
```

Read what `npm run check` prints under `Convention problems` and under
`CMS-ready warnings` before calling a section done (`TRIX.md` → CMS-ready).
Clear hardcoded copy, a prop with no doc comment and a `set:html` that takes a
prop. Hardcoded copy is a text node, or a string the markup prints, of three or
more words (a number counts as a word; a number alone is never copy). A
repeated-CSS line means compare the rules: fold true copies into one component
with a variant; a look-alike stays as it is. Never rename a class to silence the
line.

A section is done when each line holds (`TRIX.md` → CMS-ready has the detail):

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
- [ ] Where `docs/cms-import.md` exists, `npm run cms:guide` has run again since the sections changed.
- [ ] `npm run check` passes, with no CMS-ready warning left to clear, and `npm run seo` passes.

Then look at it: 390px and 1440px, every theme the page uses, the grid
overlay (Shift+G) against the design, and with reduced motion on. A change
checked only at desktop in one theme is not checked. If no browser is
available, say so and check the built HTML and CSS in `dist/` instead of
skipping the step.
