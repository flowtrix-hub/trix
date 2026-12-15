# create-trix-astro

Start a new [Astro](https://astro.build) site from **Trix**, the design-ready
framework: accessible components, a 12-column grid, one token system shared
with Figma, and agent skills that move existing sites onto it.

```sh
npm create trix-astro@latest my-site
cd my-site
npm run dev
```

The command copies the latest Trix release into `my-site`, names the project
after the folder, records the exact commit it started from (so upgrades know
what to merge against), writes a Cloudflare config of its own, and installs
dependencies using the package manager that launched it — `npm`, `pnpm`,
`yarn` or `bun`.

Run it without a directory name and it asks for one. `--ref` copies another
tag, branch or commit, and `--no-install` skips the install; with npm, options
go after `--`:

```sh
npm create trix-astro@latest my-site -- --ref main
```

Node 22.23.4 or newer on Node 22, 24.15.0 or newer on Node 24, or Node 26 and
up.

## What you get

- **Layout** — `Section`, `Row` and `Col` on a 12-column grid, `Grid`,
  `ContentWrapper`, `ButtonWrapper`, `SectionHeader`, `Spacer`
- **Content** — `Button`, `Card`; `Heading`, `Paragraph`, `Eyebrow`,
  `RichText`, `Badge`, `Tag`
- **Media** — `Img`, `Video`, `Icon`, `Overlay`
- **Interactive** — `Accordion`, `Tabs`, `Modal`, `Dropdown`, `Slider`,
  `Marquee`, `Compare`, `Counter`, `Filter`, `ThemeToggle`
- **Forms** — `Form`, `Fieldset`, `Input`, `Textarea`, `Select`, `Choice`, `Range`
- **Site** — `Nav`, `Footer`, `Breadcrumbs`, `SkipLink`, `BaseHead`, `JsonLd`

Fluid design tokens in one file, exported as Figma variables; four themes and
automatic dark mode; a style guide page; SEO, CMS migration and browser tests;
and agent skills for Claude Code and Codex.

## Documentation

[trix.b2bfolio.workers.dev](https://trix.b2bfolio.workers.dev) · source on
[GitHub](https://github.com/flowtrix-hub/trix)

## License

[MIT](https://github.com/flowtrix-hub/trix/blob/main/LICENSE), © Flowtrix.
