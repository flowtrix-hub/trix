# Building with Trix

Covers the owner's choices, the design tokens, breakpoints, layout grid,
assets, icons, fonts, content, SEO, colour mode, behaviour, CSP, the checks and
the two reference pages; then pages, components you build, drawings that scale,
and the two acceptance lists.

## The owner's choices

How a site is built is Trix's: components, tokens, plain CSS and the checks in
this guide. What the site does, how it looks and where it runs belong to its
owner. Trix recommends its way and asks; it never decides for them.

- **Recommend, then ask.** Name what Trix would do, in a line, and why it is
  recommended; then what saying no keeps. Ask the owner, one question at a
  time or as a short list, and wait for the answer.
- **Only a yes changes anything.** No, or no answer, keeps the owner's way: in
  a new site the part stays off, in a migration the source stays as it was.
- **Record it.** The answer, who gave it and the date go into `PROJECT.md`:
  under Choices for the settings below, under Decisions for the rest. A
  question nobody could answer (a skill working unattended) goes under Still
  open, and the part stays off or the source stays as it was.
- **A migration matches its source.** Its pages, URLs, headings, alt text,
  metadata, robots rules, motion, colours, spacing, breakpoints, scripts and
  cookie banner arrive as they are. Where Trix would do better (an empty alt, a
  skipped heading level, a contrast pair below AA, motion with no reduced-motion
  version), list it for the owner as a suggestion with Trix's recommendation,
  and change it only on a yes. A value the checks would reject is kept with its
  mark: `/* kept from the source — why */` on a px length or a media query,
  `/* contrast: accepted — why */` on a colour role, and `trix.allow` for a
  script.

`npm create trix-astro` asks the choices below when a project is made, and
writes each answer into `src/consts.ts` or the file named, and into
`PROJECT.md` → Choices. Without a terminal it asks nothing and leaves each
one off; `--recommended` takes Trix's recommendation for each. An agent asks
whatever is still open.

| Choice           | Where                                   | Trix recommends |
| ---------------- | --------------------------------------- | --------------- |
| Colour mode      | `COLOR_MODE`                            | `auto`          |
| Theme switch     | `THEME_TOGGLE`                          | yes             |
| Phosphor icons   | `PHOSPHOR_ICONS`                        | yes             |
| Sticky nav       | `STICKY_NAV`                            | yes             |
| Skip link        | `SKIP_LINK`                             | yes             |
| Focus ring       | `FOCUS_RING`                            | no              |
| Required marks   | `REQUIRED_MARK`                         | yes             |
| Prefetch         | `PREFETCH`                              | yes             |
| Pause buttons    | `PAUSE_BUTTONS`                         | yes             |
| Demo pages       | `DEMO_PAGES`                            | yes             |
| Security headers | `public/_headers`                       | yes             |
| Cloudflare       | `wrangler.jsonc`                        | yes             |
| Cloudflare logs  | `wrangler.jsonc` → `observability`      | yes             |
| Weekly checks    | `.github/workflows/ci.yml` → `schedule` | yes             |

`THEME_IN_MENU` in `src/consts.ts` sits beside the theme switch but is no
choice asked at project creation. `false`, the default, keeps the switch in the
bar; `true` puts it at the end of Nav's phone menu, as it was before 1.3.0.

The same holds past this list: a cookie banner, analytics, structured data,
visible breadcrumbs, a lightbox, new URLs. Each is recommended and asked,
never added on Trix's say.

## Design tokens

Two files are the source of truth, and they are the only ones you edit by hand:

- `src/styles/tokens.css`: the design system (type, spacing, radius, layout,
  motion, component settings);
- `src/styles/themes.css`: the colour themes.

Everything else derived from them is written by `npm run tokens`, which also
runs whenever you save one of them during `astro dev`. Never edit that output
by hand. `npm run check` runs `scripts/tokens.ts --check` and fails when any of
it is stale.

What `npm run tokens` writes:

- `src/styles/generated/fluid.css`: one `clamp()` per `-min`/`-max` pair,
  scaling from `--viewport-min` to `--viewport-max`;
- `src/styles/generated/text-styles.css`: a `.text-style-*` class for each
  text-style group, and the styles of `h1` to `h6` and `body`;
- `src/styles/generated/utilities.css`: utility classes for spacing, section
  space, radius, weight, line-height, letter-spacing and grid span;
- `src/styles/generated/tokens.ts`: prop types that follow the scales, such as
  `SpaceStep`, `TextStyle` and `Theme`;
- `design/tokens/*.tokens.json`: Figma variable collections, one file per mode;
- `docs/tokens.md`: the token listing people read.

A text-style group is the run of tokens under a `/* Text style — name */`
comment in `tokens.css`.

### Writing a fluid value

Here is the largest section padding, as `tokens.css` defines it:

```css
--section-space-xlarge-min: 112;
--section-space-xlarge-max: 200;
```

Those two unitless numbers are pixels. A `Section` with `paddingTop="xlarge"`
gets 112px on a screen as narrow as `--viewport-min` (320px) and 200px once it
reaches `--viewport-max` (1440px), growing evenly in between; `fluid.css` turns
the pair into `--section-space-xlarge`. Every fluid value in the file, from
`--space-6-min` and `--space-6-max` to the site margin, is authored like this,
as one number for each end of the range. Nobody types a `clamp()` by hand.

A scale grows the same way. Add a step to the source:

```css
--space-12-min: 80;
--space-12-max: 160;
```

and `--space-12` exists, along with `padding-12`, `gap-12`, `margin-top-12`, a
new member of `SpaceStep`, a Figma variable and an entry in `docs/tokens.md`. A
new text style spreads the same way: add its group to the source file, not to
the outputs.

### Colour and components

Where something should recede, add no swatch to the palette; mix its colour from
`currentcolor`. `Breadcrumbs` dims its `/` separators with
`color-mix(in lab, currentcolor 40%, transparent)`, and every theme builds
`--text-2` from the same recipe at 70%. Any strength works the same way, such as
`color-mix(in lab, currentcolor 60%, transparent)`. The palette itself is only
raw material for `themes.css`: components never name a palette colour, only the
roles a theme assigns (`--background`, `--text`, `--button-*`), which is why
they follow a theme change without edits. Beside `--button-*`, every theme sets
`--positive-*` and `--caution-*`, a background and a text each, for a state that
is going well or needs attention; `Badge` and `Tag` fill with them.

The end of `tokens.css` has five groups for the controls themselves:
`Components — button` (padding, radius, label settings and the hover lift),
`Components — field` (padding, radius and underline), `Components — card`
(radius), `Components — tag` and `Components — badge` (padding and radius).
Change `--button-radius`, `--field-padding-block` or `--card-radius` there and
every button, field or card on the site follows.

## Breakpoints

There are three:

| Token                 | Value | In px |
| --------------------- | ----- | ----- |
| `--breakpoint-small`  | 30rem | 480   |
| `--breakpoint-medium` | 48rem | 768   |
| `--breakpoint-large`  | 62rem | 992   |

A custom property can't be read inside a media query, so a component types the
rem value itself, mobile first: `@media (width >= 48rem)`. `npm run check`
rejects any media query whose width is not one of the three. It reads `width`
comparisons, `min-width` and `max-width`, in rem, em or px. A source's own
breakpoint, kept on the owner's word, ends its line with
`/* kept from the source — why */`.

The layout components take the same steps as props. `Grid` and `Col` accept
`xsmall`, `small`, `medium` and `large`; on `Col` they mean below 30rem, from
30rem, from 48rem and from 62rem. The `span-{breakpoint}-N` utility classes
follow the same three tokens.

## Layout grid

Pages sit on the grid a designer applies to Figma frames: twelve columns
(`--grid-columns`), a gutter of `--site-gutter`, an outer margin of
`--site-margin`, and content no wider than `--max-width-main`. The figures for
each frame size are in [`docs/tokens.md`](docs/tokens.md#layout-grid).

In development, Shift+G lays the grid over the page (`GridOverlay`). Any element
with `[data-grid-overlay-toggle]` switches it too.

Pick the layout from what the design shows:

- **Blocks that span columns**, such as 8 + 4, a 5 then a 6 offset by 1, or a
  centred 8: `Row` with `Col span`. Tablet and mobile stack on their own.
- **Identical repeated items**, such as cards, logos or a CMS list: `Grid`, with
  a column count per breakpoint.
- **Copy beside media**, in a stock arrangement: `ContentWrapper` (`columns`,
  `breakout`, `contain`, `sticky-*`).
- **A run of buttons or tags** as wide as their content: `ButtonWrapper`.
- **A block that sits off the grid:** a question for the designer, before it is
  a coding task.

Give `Col` breakpoint props only where the design departs from the default
stacking. Never fake columns with fixed widths or `calc()`, in any component.

## Assets

Every picture, piece of artwork and logo lives under `src/assets/`, filed by
the page that uses it. One page's files can then be found, swapped or deleted
together.

| Folder              | Holds                                                        |
| ------------------- | ------------------------------------------------------------ |
| `logo/`             | the site's own logo, used by Nav, Footer and the style guide |
| `icons/`            | the site's own icons, for `<Icon src>`                       |
| `fonts/`            | font files                                                   |
| `shared/`           | anything two or more pages use, or Nav and Footer            |
| `pages/<page>/`     | one page's files                                             |
| `cms/<collection>/` | one collection's images, written by `trix-cms`               |

`shared/` and each page folder split into the same three kinds:

- `images/`: photos and screenshots;
- `graphics/`: anything not photographic, such as illustrations, cutaway
  drawings, seals and badges, textures and abstract shapes;
- `logos/`: other organisations' logos, such as clients in a trust bar,
  accreditations, suppliers and press mastheads.

A page folder is named for its route: the root route is `home`, and deeper
routes nest. Add a kind folder only when the page has files of that kind. When a
second page needs a file, move it to `shared/` and update every import. For a
solar installer's site:

```text
src/assets/
├── logo/
├── icons/
│   └── inverter.svg
├── fonts/
├── shared/
│   └── logos/
│       └── accredited-installer.svg
├── pages/
│   ├── home/
│   │   ├── images/
│   │   │   └── fitters-lifting-panel-onto-slate-roof.jpg
│   │   └── logos/
│   │       └── harbour-housing-cooperative.svg
│   ├── pricing/
│   │   └── graphics/
│   │       └── payback-curve.svg
│   └── services/
│       └── battery-storage/
│           └── images/
│               └── wall-battery-beside-fuse-box.jpg
└── cms/
    └── installs/
```

### Files

Keep exactly one original of each picture: the largest version the source
offers, never a downsized copy. `Img` makes the smaller sizes. Name the file in
lowercase, words joined by hyphens, after what it shows:
`fitters-lifting-panel-onto-slate-roof.jpg`, `payback-curve.svg`. A platform
hash (`65a0f3c9d81e2_hero-bg.webp`) or a camera name (`DSC_0412.JPG`) is not a
name.

`public/` holds files served untouched: favicons, the social-sharing image,
video. Page imagery doesn't go there.

### Alt text

Write the alt when you place the image, on its `Img`. It says what the picture
adds to this page, in the page's own language.

- A photo that carries meaning:
  `alt="Two fitters in harnesses lifting a panel onto a wet slate roof"`.
- A logo: the company's name, `alt="Harbour Housing Cooperative"`.
- A picture with words in it, such as a chart, a quote card or a screenshot:
  repeat the words, or sum up what it presents ("Payback falls from twelve
  years to seven with a battery").
- Ornament, such as a background, a pattern or a shape: leave `alt` out. `Img`
  then writes `alt=""` and assistive technology skips it.

Never start with words naming the medium ("Image of", "Photo of"), never use
the file name, and never pack it with keywords. In a migration, keep the alt the
old site had, an empty one included. Where it had none, or only a file name,
suggest one to the owner and write it on a yes.

## Icons

`<Icon name="…" />` embeds a [Phosphor](https://phosphoricons.com) icon at
build: no icon font and no request. `weight` is one of thin, light, regular,
bold, fill or duotone. Phosphor is the owner's choice: while `PHOSPHOR_ICONS`
in `src/consts.ts` is `false`, the build stops on any `<Icon name>`, and in a
migration the source's icons stay. A project's own SVG goes in
`src/assets/icons/` and is passed as `src`:

```astro
---
import Icon from "@/components/media/Icon.astro";
import inverter from "@/assets/icons/inverter.svg";
---

<Icon name="solar-panel" weight="duotone" />
<Icon src={inverter} />
```

## Fonts

Fonts are declared in `astro.config.mjs` → `fonts`, from local files or from
one provider: Google, Adobe, Fontshare, Bunny, Fontsource or npm. Astro fetches
a provider's files at build and serves them from the site's own origin.
`--primary-family` and `--secondary-family` point at the declared families.
`BaseHead` loads every declared family and preloads only the first.

After changing fonts, start the dev server and run this, with `<dev>` its
address (such as `http://localhost:4321`):

```bash
node scripts/fonts.ts --url <dev>/style-guide --write
```

It works out how much leading to trim from the metrics inside each font file
and writes the values into the tokens. The full procedure is the fonts part of
`/trix-design-system`.

## Content

A collection is Markdown with typed frontmatter under
`src/content/<collection>/`; its files go in `src/assets/cms/` and
`public/cms/`. A headless collection instead pulls from the CMS at build, with
`cmsLoader` (`src/utils/cms/loader.ts`). The schemas in
`src/content/collections.ts` are generated: to change one, run
`scripts/cms/write.ts` again rather than editing it. `/trix-cms` has the
procedure for each platform.

## SEO

A page hands `BaseLayout` its `title`, `description`, `image` and `schema`.
Build the JSON-LD with the helpers in `src/utils/schema.ts`, and breadcrumbs
with `<Breadcrumbs>` for the trail and `breadcrumbTrail()` for its data in
`schema`. `npm run seo` audits the built output. In a project's CI,
add `--production`: it also fails on a placeholder `SITE_URL` and on Trix's
own share image and icons still in `public/`. `/trix-seo`
covers the per-page rules, the checks that keep a migrated site's rankings, and
the handoff at go-live.

## Color mode

`COLOR_MODE` in `src/consts.ts` sets it for the whole site:

- `auto`, which Trix recommends, follows the visitor's system setting.
  `ThemeToggle` in the nav (in the bar, or in the phone menu with
  `THEME_IN_MENU`), while `THEME_TOGGLE` is `true`, overrides it and
  remembers the pick; choosing the mode the system already shows clears the
  stored pick. A short script in the head writes the pick on `<html>` as
  `data-mode` before the first paint.
- `light` or `dark` pins a site designed in one mode. The build writes that
  mode into `data-mode`, and the toggle is left out. A project made without
  an answer starts in `light`.

The CSS looks at `data-mode` first and at the system setting when it is absent,
so the modes work without any script: with scripting off, an `auto` site
follows the system. In dark mode the root takes the dark theme. A section with
its own `theme` keeps it, and so does a page given a `theme` through
`BaseLayout`. A site that offers the toggle therefore sets no page-level
`theme`.

## Behaviour: our own code

Everything a page does is code written for this site; nothing third-party.
That rules out Finsweet Attributes, jQuery, Swiper, Splide, Slick, GSAP, Lenis,
Alpine, AOS, Isotope, MixItUp and any UI library like them, and any
`<script src>` pointing at another site.

### Four tiers

Go through them in order and stop at the first that covers the need.

1. **HTML.** `<dialog>` for a modal, `<details name>` for an accordion,
   `popover` for menus and tooltips, `<form method="get">` for a filter, the
   proper `<input type>`, and `loading="lazy"` for lazy loading.
2. **CSS.** `:has()` for state, scroll snap for a slider, scroll-driven
   animation (`animation-timeline: view()`) for reveals and parallax,
   `position: sticky` for pinning, `@starting-style` for entering and leaving,
   `interpolate-size` for animating to `auto`, and container queries.
3. **The build.** Astro filters, orders and paginates content, and builds
   contents tables and search indexes, with `getCollection`, `paginate()` and a
   generated page per category. Crawlers read the result, and no JavaScript is
   needed.
4. **The component's script.** A `<script>` in TypeScript, wired through
   `mount`, importing only the framework's utilities. A list the visitor
   narrows, searches, reorders or steps through is `Filter`, `FilterField` and
   `FilterItem`, which filter, sort, search and load more on their own.
   Choreographed motion uses the Web Animations API (`element.animate`).

Stay within Baseline widely available. Put anything newer behind `@supports`
or a runtime check, so the page still works without it. The browser tests run in
Chrome, Firefox, WebKit and Safari.

### What a script must do

- **Accessible:** the correct element or role, `aria-*` kept current, focus
  moved and restored.
- **Content in the markup:** with scripting off, the page still reads and its
  links work. A filter is an ordinary form that submits without script
  (`<form method="get">`).
- **State in the URL:** filter, sort and tab state lives there
  (`?category=design`), so it can be shared and survives a reload and the back
  button.
- **Smooth:** motion animates only `transform` and `opacity`, and reads layout
  before writing it. One exception: `Counter` changes its digits, in a box
  already at its final width, so nothing around it moves; the final number is
  in the HTML and nothing changes under reduced motion. Nothing switches motion
  off site-wide: every rule that moves something puts that movement inside
  `@media (prefers-reduced-motion: no-preference)`. A plain fade may stay
  outside. A script checks the same query before it animates or scrolls
  smoothly.
- **Tidy:** pass the `signal` from `mount` to every listener, observer and timer
  the script creates beyond the component's own element.

### Services and exceptions

Services the owner picks, such as analytics, a tag manager, a chat widget, a
video or map embed or a form backend, are outside this rule. They come in
through consent (`/trix-consent`) and the Content Security Policy, never as a
`<script>` inside a component. `Video youtube` is the one embed Trix builds in.
Nothing loads from YouTube until the visitor presses play; the press loads the
player from youtube-nocookie.com. With consent installed it is listed as
loading on click (`/trix-consent`).

An exception is a decision, made only when something can't be built in-house: a
WebGL scene, a Lottie animation the design supplies, a consent product the
client insists on. The owner lists the package, or the script's host, under
`package.json` → `trix.allow`, with the reason as its value:

```json
"trix": {
  "allow": {
    "three": "Rotating 3D battery on /services/battery-storage; owner approved 12 March"
  }
}
```

The package comes from npm, not a CDN, is imported by one component only, and
is logged in `PROJECT.md` → Decisions. These need no entry: Astro and
`@astrojs/*`, `@phosphor-icons/core` (icons rendered at build), `@c15t/*` (the
consent engine `/trix-consent` installs), `parse5` (reads slot HTML at build),
and imports from `astro:`, `astro/` and Node built-ins (`node:`).

### The check

`npm run check` fails on:

- an `fs-` Finsweet attribute on an element in an `.astro` file, unless
  `trix.allow` names `@finsweet/attributes`;
- an import in `src/` of a package that is neither exempt nor in `trix.allow`;
- a `<script src>` to a host not in `trix.allow`.

This is rule 5 of `scripts/conventions.ts`, covered by `tests/conventions.ts`.
Its messages quote this section's heading, so the heading must not change.

## Content Security Policy

`CSP` in `src/consts.ts` turns it on; it is off by default. When on, every page
carries a policy that limits scripts and stylesheets to the site's own origin,
and each third-party script's origin has to be added to `astro.config.mjs` →
`security.csp.scriptDirective.resources`. `<ClientRouter />` stops working with
CSP on. A site that adds `frame-src` or `default-src` lists
`https://www.youtube-nocookie.com` there for `Video youtube`.

## Checks

`npm run check` runs three steps in order: the token sync, the conventions, then
`astro check`. CI runs it on every push. The conventions, in
`scripts/conventions.ts`:

1. **Media queries:** each width matches a breakpoint token.
2. **`var()`:** every `var(--x)` names a token defined in `src/` or in the font
   config. A private `--_*` and a `var()` with a fallback are exempt.
3. **No px:** no `px` length in CSS or in `<style>` blocks. 0 and 1 are
   exempt, and so are comments and the `generated/` folder.

   A media query or px length kept from a migrated source on the owner's word
   passes 1 and 3 with `/* kept from the source — why */` on its line; it is
   then listed, not failed.

4. **Contrast:** every theme's text roles meet WCAG AA against what they sit on:
   4.5:1, or 3:1 for `heading-accent`, which is only used in headings. That
   covers `text`, `text-2` and `link-text` on the background, and every
   `--X-text…` on `--X-background…` pair a theme defines. To keep a failing pair
   on purpose, the owner ends the token's line in `themes.css` with
   `/* contrast: accepted — why */`; it is then reported, not failed.
5. **Our own code:** packages, script sources and `fs-` attributes, as in
   [Behaviour: our own code](#behaviour-our-own-code).
6. **Real tables:** no `role="table"`, `"row"`, `"cell"`, `"rowgroup"`,
   `"columnheader"` or `"rowheader"` on anything but a table element, as in
   [Building a page](#building-a-page).
7. **Notices:** each folder in `src/assets/fonts/` holds its licence file and
   has its section in `THIRD-PARTY-NOTICES.md`, and every file the notices
   point at exists.
8. **No HTML props:** `set:html` never takes a prop's value
   ([CMS-ready](#cms-ready), rule 3).
9. **No hardcoded copy:** a text node, or a string the markup prints, of three
   or more words (a number counts as a word; a number alone is never copy) in a
   content, section or chrome component (`src/components/global/`) is a prop's
   default (rule 1).
10. **No repeated CSS:** the same declarations in three components, or the same
    class role (`price_badge`, `hero__badge`) in three content or section
    components. Warning.
11. **Prop docs:** every prop of a content, section or chrome component has a
    one-line doc comment, and so does every field of its types, item types
    included. `class` is the exception.

Rules 8, 9 and 11 are warnings while `CMS_READY` is `false` or unset; 10 always
is. Warnings print under `CMS-ready warnings (N):` and never fail the run.
[CMS-ready](#cms-ready) has the detail.

`npm run seo`, after the build, checks what search engines read and the
CMS-ready rules it can see in the built pages ([CMS-ready](#cms-ready)).

## The style guide and components pages

`/style-guide` and `/components` are the built-in reference, generated from the
library with its default settings. Their files are in `src/demo/`.
`astro dev` always serves them; the build includes them, and the nav and footer
link to them, only while `DEMO_PAGES` in `src/consts.ts` is `true`. Expect them to look
finished: spacing even, nothing touching. In a section, the parts (title, text,
buttons, demos) sit one `gap` apart, sections are evenly spaced, and no part
touches its neighbours.

After any design-system change, such as tokens, a component default or the text
margin tokens, look at both pages at 375px and 1440px before you finish. The
changes that most often break them:

- **Text margin tokens at `0rem`,** typical in migrated Webflow sites. Eyebrow,
  heading and paragraph lose their separation unless a container `gap` gives
  it. That hits text inside `ContentWrapper`, `Card` and `Col`; give such text a
  `gap` where it sits.
- **A new `gap` or padding default on `Section`.** It reaches every page that
  relied on the old one. Rather than reverting, type the previous value at those
  places (`gap="…"`, at the project's closest step).
- **A remapped spacing scale.** Update the figures typed on these pages, and in
  `src/components/content/StyleGuide*`, as well: `gap`, `rowGap`, `marginTop`,
  and the spacing and radius utilities.

## Building a page

A page is a run of sections, each a content block whose copy is props
([CMS-ready](#cms-ready)). Each band is assembled from the library's layout
parts:

| On the page              | Part                            | What it settles                                                                                              |
| ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| a band of the page       | `Section`                       | the colour theme, the padding at each end, and the `gap` that spaces what it holds                           |
| a short block of text    | `ContentWrapper`, never a `div` | one private value, `--_alignment`, lines up all it holds; `centered` (on `stack`) moves it all to the middle |
| columns                  | `Row` / `Col`                   | each column's width in tracks, per breakpoint                                                                |
| a set of repeated items  | `Grid`                          | the column count, per breakpoint                                                                             |
| a carousel               | `Slider`                        | how many slides fit across, per breakpoint                                                                   |
| data in rows and columns | `<table>`, never `div`s         | header cells that name each cell's row and column for a screen reader                                        |

A heading over three tips, for instance, is a content block,
`src/components/content/TipsGrid.astro`, built from those parts. Its copy is
props, and each default is the design's copy:

```astro
---
import type { ComponentProps } from "astro/types";
import Section from "@/components/wrapper/Section.astro";
import Heading from "@/components/typography/Heading.astro";
import Grid from "@/components/wrapper/Grid.astro";
import Card from "@/components/item/Card.astro";

export type Tip = {
  /** The tip's heading. */
  heading: string;
  /** The tip's text. */
  text: string;
  /** The words on the tip's button. Without them, no button. */
  buttonLabel?: string;
  /** Where the tip's button goes. */
  buttonHref?: string;
};

type Props = Pick<
  ComponentProps<typeof Section>,
  "render" | "theme" | "paddingTop" | "paddingBottom"
> & {
  /** The section's heading. */
  heading?: string;
  /** The tips, in order. */
  tips?: Tip[];
};

const {
  heading = "Before a viewing night",
  tips = [
    { heading: "Dress warm", text: "The roof gets cold after ten." },
    { heading: "Bring a red torch", text: "White light spoils night vision." },
    {
      heading: "Book a telescope",
      text: "Twelve are free each evening.",
      buttonLabel: "Reserve one",
      buttonHref: "/telescopes",
    },
  ],
  ...rest
} = Astro.props;
---

<Section {...rest}>
  <Heading tag="h2" variant="h3">{heading}</Heading>
  <Grid small={2} large={3}>
    {tips.map((tip) => <Card {...tip} />)}
  </Grid>
</Section>
```

The page then writes only its sections, one after another:

```astro
<Layout title="Viewing nights">
  <HeroViewing />
  <TipsGrid theme="dark" paddingBottom="large" />
</Layout>
```

Inside a band, arranging parts, however many columns it takes, is never
grounds for a further component. Any component other than a content block
earns its place through CSS or script tied to a particular element and what it
holds ([Components you build yourself](#components-you-build-yourself)).

`<Fragment>` is only for a named slot that takes several siblings.

**Spacing.** The container's `gap` spaces a section's parts; `Section`'s `gap`
changes it for the whole section. For an exact adjustment at one spot, use
`<Spacer size>`, which cancels the gap on each side of it. Never push the
container about with margins.

**Imagery.** A page's pictures go in `src/assets/pages/<page>/`, each with alt
text (see [Assets](#assets)).

**Tables.** Content read across a row and down a column (a comparison, a plan's
features, a timetable, a spec sheet) is a `<table>`, whatever it looks like:

- column headings are `<th scope="col">` in a `<thead>`;
- a row's label is `<th scope="row">`;
- every other cell is a `<td>`, in a `<tbody>`.

A `<caption>`, or `aria-labelledby` pointing at the heading above, gives the
table a name a screen reader announces. The look is CSS on those elements. On a
phone a row can stack into a card, with each `<td>` carrying a `data-label` that
CSS shows as its column's name. A Markdown table in a collection renders as a
`<table>` already. Cards, logos and columns of text are not tables; they stay
`Grid` or `Row` / `Col`. Never build a table from `div`s or a CSS grid, and never
patch one with `role="row"` or `role="cell"`: `npm run check` fails on those
roles anywhere but a table.

**Background video.** A video behind a section goes in `Section`'s `background`
slot, and it gets a pause button like any other while `PAUSE_BUTTONS` is
`true`:

```astro
<Section theme="dark">
  <Video slot="background" src="/video/roof-timelapse.mp4" autoplay loop />
  <ContentWrapper>…</ContentWrapper>
</Section>
```

A loop never ends, and WCAG 2.2.2 asks that anything moving for longer than
five seconds can be paused. The button may go only from a clip that runs five
seconds or less and stops at its end (`loop={false}`), with
`pauseButton={false}`. Visitors who ask for reduced motion see the video held
still either way.

## CMS-ready

Every Trix site is ready for a CMS from its first section: an editor, an
import script or a headless CMS can fill any page without touching its
markup. `CMS_READY` in `src/consts.ts` is `true`, and the rules hold for every
site, a migration included.

1. **All visible copy is a prop**: every heading, paragraph, label, button
   label and link, list item, caption, stat and content image (`src` and
   `alt`) in a content, section or chrome component. Each prop is optional,
   and its default is the design's copy, so a page that passes nothing renders
   the design exactly.
2. **Repeated items are one array prop**, typed with an exported item type
   (`export type Tip`). Never numbered props such as `card1Title`.
3. **No HTML in a copy prop.** A heading with a muted part, an accent part or
   a line break gets one string prop per part, and `set:html` never takes
   copy. Rich text from a CMS's rich-text field is the exception: it goes
   through `RichText`, as rich text, not as a copy prop.
4. **One root per section.** A section component renders exactly one root
   element, and its `<script>` goes inside that root, before the closing tag.
5. **A page is a run of sections.** Inside the layout, a page writes only
   section components, one after another: no loose markup, `<script>`,
   `<style>` or `slot=` child between them.
6. **JSON-LD lives in the head.** Components never print structured data. The
   page builds it with `src/utils/schema.ts` and passes it to the layout's
   `schema`; `breadcrumbTrail()` gives `Breadcrumbs`' trail, and an FAQ's
   `faqPage()` goes the same way.
7. **Chrome takes props too.** `Nav` and `Footer` take their copy as props
   (addresses, email, legal links, CTA labels), with defaults. Chrome is the
   layout: `BaseLayout` renders `Nav` and `Footer`, never a page.
8. **Decoration is marked, not modelled.** An illustration or mock-up is
   `aria-hidden`, or `role="img"` with a label prop, and nothing inside it is
   a CMS field. `Img` without `alt` marks itself `aria-hidden`.
9. **Scripts read counts from the DOM**, never a hardcoded number of items.
10. **Visuals survive content changes.** Glows, masks and backgrounds scale
    with their container, not with the design's exact text length.
11. **A shared view takes a page id.** When one view component renders
    several routes, each route passes its own page id down (`bcmsPage` for
    BetterCMS).

**Variants over new components.** The same content with a different look is a
variant of one component; different content is a component of its own. A part
used in three or more places becomes shared. A variant changes only the look,
never the content's shape, and bespoke CSS is only for what is truly unique to
one section. The library already holds the parts sites copy most: `Badge` and
`Tag` for a small label and a keyword, `SectionHeader` for a section's title
block with its action. Use them rather than writing the look again.

**Take inventory before building a page.** Before writing a section, map each
element of the design or source to a component in `src/components/` or one of
its variants. Only what nothing covers is new. Write each new component, with
its one-line reason, in `PROJECT.md` → Decisions, dated.

**What `npm run seo` checks.** On the built site it fails a page whose `<main>`
holds anything but sections, whose `<body>` holds JSON-LD, whose content image
has an empty `alt` outside `aria-hidden` or `role="img"`, or which has more than
one h1. While `CMS_READY` is `false` or unset these are warnings.
`/trix-upgrade` brings it into a site built before it as `false`. When the owner
keeps something a check rejects, such as two h1s or an empty alt kept from a
migrated source, it stays `false`, and `PROJECT.md` records why. The demo routes
are left out while `DEMO_PAGES` is on. Anything a page would place on its own, a
`Modal` or a framework island, goes inside a content block, so `<main>` still
holds only sections.

**What `npm run check` checks.** Four checks read the source of the components
([Checks](#checks), rules 8 to 11). **No HTML props** fails a `set:html` that
takes a prop's value, however the prop is renamed on the way; HTML from a slot
is fine, and so is `RichText`. **Prop docs** fails a prop of a content, section
or chrome component with no one-line doc comment, and a field of its types, item
types included, because the CMS import guide lists them; `class` explains itself
and is excepted. An item type is exported and written over several lines, each
field with its own comment, then used as `links?: Link[]`:

```ts
export type Link = {
  /** The link's words. */
  label: string;
  /** Where the link goes. */
  href: string;
};
```

**Prop docs** also fails a prop whose type the reader can't see into: one a
schema gives (`z.infer<…>`, `CollectionEntry<…>`), or one inside a wrapper it
can't follow (`Pick<Card, "title">[]`). Write the type out field by field as a
named type, as above; where the data is a collection entry, the page maps the
entry's fields to the props, as the pages the CMS scaffold writes do.

**Hardcoded copy** fails a text node, or a string the markup prints, of three or
more words (a number counts as a word; a number alone is never copy) in a
content, section or chrome component, outside `aria-hidden` and `role="img"`,
inside a `{render && (…)}` or a `.map(…)` as much as beside them: make it a prop
whose default is that text. Any other string of three or more words in an
expression's code is read as well, so keep a string that is code, such as a
class list or a lookup key, in the frontmatter. While `CMS_READY` is `false`, or
when `src/consts.ts` doesn't set it, all three are warnings. One more only ever
warns: **Repeated CSS** is the same block of three or more declarations in three
components, or the same class role (`_badge` in `price_badge`, `__badge` in
`hero__badge`) in three content or section components, `_wrap` and `__wrap`
excepted: share it as a component or a variant, or compare the rules and keep a
look-alike. A shared class name alone is not a copy. Warnings print under
`CMS-ready warnings (N):` and never fail the run, and errors print under
`Convention problems`. A new project prints neither. The demo's own components
are not CMS content, so the copy, class and repeated-CSS checks skip them;
repeated CSS also leaves out `@property` bodies and `@keyframes` steps.

**Proving a refactor.** `npm run snapshot` saves the build; after the change,
`npm run snapshot:diff` builds again and names every file that differs. Moving
copy into props should change nothing but the escaping, since Astro escapes a
prop's text; `/trix-cms-ready` → Prove names what may differ. `snapshot:diff`
lists a page whose parsed document is the same (it differs only in how the HTML
is written: escaping such as `'` against `&#39;`, attribute quoting, optional
tags) under "Same page after parsing", apart from `changed:`; it still exits 1,
so read that list and accept it by hand. Script and JSON-LD text, a tag against
the same text printed as `&lt;b&gt;`, a different doctype and a no-break space
against a space stay under `changed:`.

A site built before 1.3.0 is made CMS-ready by `/trix-cms-ready`: it moves each
section's copy into props, proves the build unchanged, and switches `CMS_READY`
on once the checks pass. `npm run cms:guide` writes the site's own
`docs/cms-import.md`: its routes, their sections in order, and each section's
props and its items' fields. Rerun it after the sections change; its
`## Notes` are kept.

## Components you build yourself

A content block holds one band of a page and its copy, as props
([CMS-ready](#cms-ready)). Any other component holds CSS or script tied to a
particular element and what it holds. Such code is written into the component,
not into a page. Styles used across the whole site sit in `src/styles`: the
tokens, utilities and patterns.

Custom components come in two kinds, both named for their role and then their
variant:

| Kind              | Lives in                  | For instance                  |
| ----------------- | ------------------------- | ----------------------------- |
| content block     | `src/components/content/` | `FaqTwoColumn`, `StatsInline` |
| section component | `src/components/section/` | `StoryPinned`                 |

A section component exists only for code that controls the `Section` element
itself. The `section/` folder is created along with the first one.

**Where its edges fall.** For a testimonial that flips over when clicked, the
component is the testimonial itself, with its flip script and CSS, and nothing
around it. Classes inside and outside it follow this table:

| Element                            | Its classes                                                        | A look of its own    |
| ---------------------------------- | ------------------------------------------------------------------ | -------------------- |
| a plain tag such as `<blockquote>` | a custom class, kept in the tightest component whose CSS styles it | that component's CSS |
| a library component such as `Grid` | utilities only, and no custom selector reaches inside it           | a new variant        |

So a class such as `testimonial_name` goes on a plain `<p>`, never on a
`Paragraph`.

**What the props are.**

- Props carry content. Size and colour reach the component as utilities in
  `class`, never as props of their own.
- Every piece of visible copy is a prop, its default the design's copy
  ([CMS-ready](#cms-ready), rules 1 to 3).
- Where callers choose the heading `tag`, the component fixes `variant` itself.
- A component built on `Section` takes four props via `Pick`: `paddingTop`,
  `paddingBottom`, `theme` and `render`, from `ComponentProps<typeof Section>`
  (`astro/types`). Its root takes everything else as `...rest`, and no prop
  name or type is ever copied by hand:

```astro
---
import type { ComponentProps } from "astro/types";
import Section from "@/components/wrapper/Section.astro";

type Props = Pick<
  ComponentProps<typeof Section>,
  "render" | "theme" | "paddingTop" | "paddingBottom"
> & { panels: string[] };

const { panels, ...rest } = Astro.props;
---

<Section {...rest}>…</Section>
```

## Styling acceptance list

Styling that fails any item below is not accepted.

**Caught by `npm run check`**

- [ ] Each media query's width is one of the `--breakpoint-*` values in
      `tokens.css`, written out as a literal rem value.
- [ ] No length is in `px`.

**Checked in review: a library component**

- [ ] A setting repeated on every use, such as `headingTag="h2"` on each `Card`
      or one utility or attribute on each image, moves to one place. For a
      design value that place is `tokens.css`; otherwise it is the prop's
      default, or a new prop whose default suits most uses.
- [ ] Instances that need the whole component styled another way opt into a
      variant of it.
- [ ] No CSS is written for a look one of its variants already gives.
- [ ] At the call site it takes utility classes only. No custom class goes on
      it, and no custom selector reaches into it from anywhere.

**Checked in review: your own markup**

- [ ] Custom CSS reaches only the bare HTML of the component it lives in.
- [ ] A `<style>` element marked `is:global` in the component carries its CSS,
      under `@layer components`. Nothing under `src/pages` has a `<style>`
      block.
- [ ] Utilities that only work as a set become a variant. One utility on an
      element, or two unrelated ones, stay as they are.

**Checked in review: class names**

```html
<div class="press-list_wrap">
  <h2 class="press-list_title text-style-h3">In the press</h2>
  <p class="press-list_text">Recent coverage, newest first.</p>
  <ul class="press-list_layout">
    …
  </ul>
</div>
<div class="tabs_wrap side">…</div>
```

- [ ] The root ends in `_wrap`: `.press-list_wrap`, `.hero-home_wrap`,
      `.cta-main_wrap`. Only a class that belongs in `src/styles/patterns.css`
      or `src/styles/utilities.css` goes without.
- [ ] Each child starts with the family name and ends with its purpose:
      `.press-list_title`, `.press-list_text`, `.press-list_layout` (or
      `_list`). A mechanism such as `_grid` or `_flex` is never the suffix.
- [ ] A variant is one extra unprefixed class beside the `_wrap` one: `side`
      in `.tabs_wrap.side`.
- [ ] A shared class such as `text-style-h3` or `theme-invert` goes on the same
      tag as the custom class, as on the title above. The custom class holds
      overrides only.

**Checked in review: queries and units**

- [ ] Each breakpoint has one query per component, nested in the affected
      rule; no child and no single property gets one of its own. A variant has
      a separate query only when the variants break at different widths, as in
      `ContentWrapper`.
- [ ] Units match their job:

| Unit  | Used for                                                         |
| ----- | ---------------------------------------------------------------- |
| `rem` | lengths                                                          |
| `em`  | what scales with the text: tracking, and icons sized to the text |
| `ch`  | the maximum width of a run of text                               |
| `px`  | nothing: `npm run check` rejects it                              |

## Drawings that scale as one piece

Say a hero carries a drawn map of a delivery route whose stops should light up
one after another. Exported as an image, no stop can be scripted; laid out in
rem, the stops drift out of place as the screen narrows. Build it instead on an
artboard: one element that carries an `aspect-ratio` and
`container-type: inline-size`. Its contents are sized in `cqw` alone. The
whole drawing then follows the width of that element, while each part stays a
live element you can replace or animate. A device mockup or an illustration
works the same way. Nowhere else does Trix step around its rem tokens on
purpose. The `trix-scaling-graphic` skill has the steps.

## Component acceptance list

A component is unfinished while any item below is unmet. After the first item,
the groups follow a component file from the top (frontmatter, markup, script),
so read them beside it. Tooltips and the order of props also get a library-wide
audit from the `trix-audit-props` skill.

- [ ] What does it hold that the page could not? A content block holds one
      band of the page, its copy as props. Any other component holds CSS or
      script, and wraps only what that code acts on.

**The frontmatter**

- [ ] One prop order serves both the type and the destructuring. It runs:
      `render`; what differs per instance; `variant`; the props only some
      variants accept; settings seldom changed; `class` and `...rest` last.
- [ ] Props only some variants take form a discriminated union keyed on
      `variant`, typed `never` in each branch that lacks them, so `astro check`
      rejects a misplaced prop: `<Card variant="stacked" theme="dark">` fails.
- [ ] `Astro.props` is cast to `AllProps`, a looser type in which every
      variant's props are optional, before anything is pulled out of it; `Card`
      and `Img` show the pattern.
- [ ] Restyling a library component means adding to it, a variant or a prop,
      rather than making a copy.
- [ ] A heading, paragraph or `text-style-*` element the component lays out
      as flex or grid switches its trim boxes off in its own rule:
      `&::before, &::after { content: none; }`.
- [ ] Copy a shared prop's tooltip from a component that already has it
      (`render`'s is the same everywhere); change it only where this
      component's prop does something else.
- [ ] Whatever arrives in `class` from a caller is utilities.

**The markup**

- [ ] `render` defaults to `true`. An absent required prop, a blank required
      slot or `render={false}` leaves the component out of the page.
- [ ] Whether a slot is empty is judged with `slotContent` (`@/utils/slots.ts`,
      in `src/utils/slots.ts`), never with `Astro.slots.has`.

**The script**

- [ ] Elements are set up with `mount` (`@/utils/mount.ts`, in
      `src/utils/mount.ts`), which runs again after each `ClientRouter`
      navigation. Its `signal` goes to everything attached beyond those
      elements: `document` and `window` listeners, media query listeners,
      observers, timers.

**Comments, anywhere in the file**

- [ ] Three kinds and no others: a tooltip on each prop, banners marking where
      a stylesheet's parts begin, and a one-line label above every page
      section.
