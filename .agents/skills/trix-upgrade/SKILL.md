---
name: trix-upgrade
description: >-
  A three-way merge between the Trix release a site was made from, the site as
  it stands today, and the newest release. It carries the owner's own edits
  across and brings the framework code around them up to date. Use when someone
  wants the newest Trix components in an existing site, the framework updated,
  or Trix upgraded.
---

# Upgrading to the newest Trix

A Trix site holds its own copy of the framework instead of installing it as a
package, so taking a new release means merging, not reinstalling. Three trees
take part. **`base`** is Trix at the exact commit the site was made from. **The
site** is the project as it is today. **`latest`** is the release you are
moving to. Wherever the site differs from `base`, that difference is the
owner's work; wherever `latest` differs from `base`, it is Trix's.

When the trees disagree and the merge can't settle it, ask the owner.

## Which release, which commit

- `latest` is a tagged release, pinned with `#<tag>`. Step 3 says how to find
  the tag.
- The merge base is always the commit in the site's stamp, whichever release
  `latest` is. Step 3 says where to find a commit from before Trix 1.0.0.
- `CHANGELOG.md` says what every release changed. Read it in step 4, before you
  look at any diff.
- Trix records its version twice: in `CHANGELOG.md`, and as `trix.version` in
  `package.json`. This skill has no version of its own: it is the one in the
  release you fetched it from.

## The starting point

The stamp is the `trix` object in the site's `package.json`, shaped
`{ version, commit, created }`. `npm create trix-astro` writes it when it makes
a site; a site set up by hand gets one by following `/trix-new-project`. Read
it from the project root:

```bash
node -p "JSON.parse(require('fs').readFileSync('package.json')).trix ?? 'unstamped'"
```

- `base` is Trix at `commit`; `version` may be absent.
- The site's own `version` field, at the top of `package.json`, is not read.
- **No stamp**: `base` is Trix's first release, `v0.4.0` in its old home
  (step 3), and the report opens by saying so.

## Steps

Keep to this order. Each step works on what the one before it left.

### 1. A clean tree and an anchor commit

```bash
git status --porcelain
```

The output must be empty. If anything is listed, stop and tell the owner:
those changes are theirs to commit or set aside.

Then note the commit the upgrade starts from as `<anchor>`:

```bash
git rev-parse HEAD
```

At the end, `git diff <anchor>` shows the whole upgrade.

### 2. A record of how every page looks now

Do this before a single file changes.

Start the dev server and ask it for its address:

```bash
npx astro dev --background
npx astro dev status
```

The script reads that address from `npx astro dev status` itself;
`TRIX_BASE=<address>` in front of it overrides that. Capture:

```bash
node .agents/skills/trix-upgrade/visual-check.mjs capture before
```

Every static route is taken at two widths, desktop and mobile, into
`.trix-upgrade/before/`. Step 8 measures against this set. If the script stops
because nothing answered at the address, the server isn't up: start it and run
the capture again.

### 3. Local copies of `base` and `latest`

Fetch both before sorting or merging anything.

For `base`, make the folder first, then unpack Trix into it at `<commit>`, the
`trix.commit` you read from the stamp:

```bash
mkdir -p .trix-upgrade/base
curl -fsSL https://codeload.github.com/flowtrix-hub/trix/tar.gz/<commit> | tar -xz -C .trix-upgrade/base --strip-components=1
```

If that fails, the commit isn't in flowtrix-hub/trix. Trix moved there at 1.0.0
with a new history, so a commit stamped before the move exists only in Trix's
old home, aditya-flowtrix/trix. Go by the stamp's `version`:

- **1.0.0 or later**: put `v<version>` in place of `<commit>` and run the
  command again. The report says the base is that release, not the exact
  commit.
- **Below 1.0.0, or absent**: the old home is private, so download through the
  GitHub CLI, signed in to an account that can read it:

  ```bash
  gh api repos/aditya-flowtrix/trix/tarball/<commit> | tar -xz -C .trix-upgrade/base --strip-components=1
  ```

  If that fails as well, the account can't read the old home and there is no
  `base` to merge from. Stop and tell the owner.

For `latest`, list the published tags:

```bash
git ls-remote --tags https://github.com/flowtrix-hub/trix
```

`<tag>` is the highest `vX.Y.Z` in that list. Its commit is the SHA on the
tag's `^{}` line when there is one, and on the tag's own line otherwise. Note
both; step 10 writes them into the stamp. Then:

```bash
npx degit flowtrix-hub/trix#<tag> .trix-upgrade/latest
```

`.gitignore` already lists `.trix-upgrade/`, so none of this is ever committed.

### 4. A decision for every framework file

Start with `CHANGELOG.md`: read every release from the stamp's up to `<tag>`, so
you know what changed before you open a diff. Then settle each path:

| Path                                                                                 | What happens to it                                                                     |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `.agents/skills`                                                                     | Merged file by file, by the grid below. The owner's edits to a skill stay.             |
| `src/styles/generated/`, `design/tokens/`, `docs/tokens.md`                          | Never merged. `npm run tokens` regenerates them from the merged tokens in step 5.      |
| `src/styles/tokens.css`, `src/styles/themes.css`                                     | Merged one token at a time (step 5).                                                   |
| Components, layouts, styles, utils, `scripts/`, `tests/`, `.github/workflows/ci.yml` | Merged file by file, by the grid below.                                                |
| `src/pages`, `src/content`, `src/assets`, `PROJECT.md`                               | The owner's, always. Never overwritten, though their code still gets step 6's updates. |

`PROJECT.md` is the project's record: its migration notes and its design-system
decisions. Older sites kept that record in a skill file instead, under a
**This project** section. If a skill has that section filled in, copy it
unchanged onto the end of `PROJECT.md` first, then take `latest`'s skill
without it and mention the move in the report. That append and the
**Choices** of step 9 are the only edits an upgrade makes to `PROJECT.md`.

For each remaining file, ask two things: has the site changed it since `base`,
and has `latest`?

|                         | `latest` same as `base`                        | `latest` changed it                                                         |
| ----------------------- | ---------------------------------------------- | --------------------------------------------------------------------------- |
| **Site same as `base`** | Nobody touched it: leave it.                   | Only Trix changed it: take `latest`'s copy.                                 |
| **Site changed it**     | The owner's override: keep the site's version. | Both sides changed it: merge three ways; every conflict goes in the report. |

### 5. Merged token files

Neither `tokens.css` nor `themes.css` is swapped whole: each token is settled
on its own.

A site still on Trix 0.2 takes 0.3's names before any merging. Run the rename
once to see what it would do, then again to do it:

```bash
node .agents/skills/trix-upgrade/rename-scale-names.mjs
node .agents/skills/trix-upgrade/rename-scale-names.mjs --write
```

One run covers the whole rename:

- `--space-N` becomes `--space-(N-1)`, and the `gap-N`, `padding-*-N` and
  `margin-*-N` utilities and the spacing props step down with it.
- `--radius-medium` becomes `--radius-main`, and some line-height and
  letter-spacing names change too.
- 0.3 renamed scale tokens and changed no value, so step 8 should find nothing
  on screen moved by the rename.

Rename `.trix-upgrade/base` the same way, running the script from inside that
folder, so both sides of the merge use 0.3 names.

Three 0.2 tokens have no 0.3 name:

| Token                    | Value in 0.2 |
| ------------------------ | ------------ |
| `--letter-spacing-tight` | -0.02em      |
| `--line-height-medium`   | 1.2          |
| `--space-1`              | 4px          |

If the site uses any of them, the script stops and lists every place. For each
token, the owner picks: keep it as a token of the site's own, or write its value
in place.

Then merge, token by token:

| Token                      | Result                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Added by Trix              | Trix's value, placed in the section `latest` puts it in.                                                        |
| Edited by the owner        | The owner's value. If Trix changed it too, the report gives both values and the owner decides.                  |
| Untouched by the owner     | `latest`'s value.                                                                                               |
| Removed or renamed by Trix | Handled by the rename script above for 0.2 → 0.3, with the owner's choice for the three tokens it can't rename. |

For example, the owner set `--radius-main` to `0` for square corners, and the
new release changes Trix's default for it. The merged file still says `0`, and
the report shows `0` beside Trix's new value.

Only after the merge:

```bash
npm run tokens
```

It rebuilds the derived CSS, the prop types, the Figma variable files and the
token docs from the merged result.

### 6. Site code on the current conventions

Work out from the `base`-to-`latest` diff what Trix renamed, moved or removed.
Then bring `src/pages`, and any code of the owner's outside it, in line with
each of those changes.

- **A prop or class renamed**, say a prop `tone` → `theme`: change every use.
- **A component renamed or moved**: change every import and every tag.
- **A component Trix deleted**: the `base` file goes into a components folder
  the site owns, and build and capture must show no change. Kept alive lists
  it, with its successor when there is one.
- **A prop Trix removed**: each one goes to the owner, one at a time, before
  anything changes. The owner's options:
  - keep it, as a local override in the site;
  - remove every use of it;
  - adopt its successor.

  Record each answer under Answered.

Across 1.4.0:

- **`--field-radius` takes one length.** For a site made before 1.4.0, search
  its CSS for `--field-radius`. A value with two lengths or a slash (`8px 4px`,
  `8px / 4px`) no longer applies, and the field corners go square. Show the
  owner the old value and ask which single length keeps the look. Change
  nothing without a yes, and name the change under Migrated.

Across 1.3.0, which makes every site CMS-ready (`TRIX.md` → CMS-ready):

- **`CMS_READY` comes in as `false`**, though `latest` has `true`: the site
  was built before the rules, and `npm run seo` would fail it. The CMS-ready
  checks then only warn. It is how the site is built, not an owner's choice,
  so it never goes under **Choices** in `PROJECT.md`. Say so in the report,
  under Still open, and point to `/trix-cms-ready`, which converts the site
  and sets it to `true` once the checks pass.
- **`Breadcrumbs` lost its `schema` prop**, and its JSON-LD moved to the
  head. This one is the exception to the rule above: it doesn't go to the
  owner, since search reads the same data from the head. Drop `schema` from
  each `<Breadcrumbs>`, and where it was on (the default), pass
  `breadcrumbTrail(items, Astro.url)` from `@/utils/schema.ts` to the
  layout's `schema`, beside what the page passes already. Name each page
  changed under Migrated.
- **`Nav` and `Footer` take their links as props.** Where the site edited
  their link lists, carry each plain link (a label and an address) into the
  `links` the layout passes. A group of links (a `Dropdown` with its
  `nav_sub` list) stays as markup in Nav's list, after the links. Keep the
  owner's other edits to the two files.
- **Consent copy is props.** A site with `/trix-consent` installed hand-added
  `<li hidden data-consent-open>` to `Footer.astro`. Remove it and pass the
  button's wording as `consentLabel` on `<Footer>` in `BaseLayout`. Where the
  merge leaves the site's `Footer` without a `consentLabel` prop, add it as
  `/trix-consent` step 3 says. `ConsentBanner.astro` belongs to the site and
  hardcodes its copy: merge it three ways, the template at the site's base
  release (in `.agents/skills/trix-consent/templates/` at `base`) against the
  site's file and against the template at `latest`. Keep the owner's other
  edits, then move each of the site's own words (the button labels, the panel
  heading and text) into the new template's props (`rejectLabel`,
  `acceptLabel`, `chooseLabel`, `panelHeading`, `panelText` and the rest),
  keeping the site's wording. A `panelText` that names the footer button says
  what `consentLabel` says. Name both under Migrated.
- **The template's home and 404 became content blocks**, `HeroHome` and
  `NotFound`. `src/pages` is the owner's, so the site's pages stay as they
  are and the two components arrive unused: list them under Taken from
  latest.
- **The theme switch moved out of `Nav`'s phone menu** into the bar. For a
  site whose base is before 1.3.0, set `THEME_IN_MENU = true` in
  `src/consts.ts`, so the switch stays where visitors had it, and ask the owner
  where it goes on a phone: Trix recommends the menu, the place the site had.
  Only an owner who chooses the bar gets `false`. Until the owner answers, the
  switch stays in the menu, and the question goes under Still open. Record an
  answer under Answered, as for any owner choice. Where the site edited that
  part of `Nav`, keep the owner's version and set nothing. A site whose base is
  1.3.0 or later already has the switch in the bar: change nothing, and name
  `THEME_IN_MENU` in the report as an option, since the switch can go back
  into the phone menu with it.
- **`Img` without `alt` adds `aria-hidden="true"`.** Nothing to do; it
  changes nothing a visitor meets. List it in the report.
- **`Card`'s `eyebrow`, `heading` and `text` are plain text.** Where a
  `Card` call passes markup in one of them, move it to
  `<Fragment slot="eyebrow">`, `<Fragment slot="heading">` or
  `<Fragment slot="text">`; plain text stays as a prop. Literal markup in
  those props prints the same as before, so adopt that without asking. A
  dynamic value (`text={post.data.excerpt}`) that holds markup or entities now
  prints escaped: search the site for every expression passed to `Card`'s
  `eyebrow`, `heading` and `text`, and move any that carry markup into the
  named slots. Name each page changed, and what changed in it, under
  Migrated.
- **`npm run check` reads the components' source for CMS-ready rules.** The
  site's own components may now print `CMS-ready warnings`: copy written into
  the markup, repeated CSS, a prop with no doc comment, a `set:html` that
  takes a prop. While `CMS_READY` is `false`, none of them fails the run. List
  them in the report under Still open, for `/trix-cms-ready`, and fix none
  here.
- **The CMS scaffold writes a content block.** `write.ts --scaffold` now
  writes `src/components/content/<Name>Entry.astro` and a page that holds only
  that block. Pages the site scaffolded before stay as they are and keep
  working. `/trix-cms-ready` converts such a page into a content block. For
  a page the site never edited, you can instead delete it and run the scaffold
  again: it writes the block and the slimmer page, and re-imports the
  collection.

Across 1.2.0, two more:

- **The demo pages moved.** `style-guide.astro` and `components.astro` left
  `src/pages/` for `src/demo/`, and `astro.config.mjs` adds their routes only
  while `DEMO_PAGES` is `true`. Move the site's two files to `src/demo/`:
  untouched ones take `latest`'s copies, and edited ones keep the owner's
  edits, merged by the grid. A site that had deleted them gets
  `DEMO_PAGES = false`, so they stay gone.
- **No generator tag.** `BaseHead` no longer writes
  `<meta name="generator">`. Nothing on screen shows it, so the report says
  so under Taken from latest.

### 7. A passing check and build

Dependencies and versions:

- [ ] Compare `astro` in the site's dependencies with the version the merged
      release declares. Bumping is the owner's choice: ask.
- [ ] Bump Astro and the `@astrojs/*` integrations only with
      `npx @astrojs/upgrade`, never by hand. After a bump, the gate's build
      below must leave the sitemap in `dist/`.
- [ ] If Astro is a major version behind, list it under Still open for the
      owner to decide.
- [ ] If the merged release's `engines.node` floor is higher than the site's,
      raise the site's to it. The floor comes from Astro, and CI reads it to
      pick its Node. Left stale, `npm ci --engine-strict` fails on the site's
      first push.

Then the gate:

```bash
npm run check && npm run build
```

Both must come back clean before step 8 captures anything.

### 8. Every visual difference explained

The dev server must still be running. If Astro or the config changed, restart
it; the script finds the new address the same way. Then:

```bash
node .agents/skills/trix-upgrade/visual-check.mjs capture after
node .agents/skills/trix-upgrade/visual-check.mjs compare
```

The script drives a headless Chrome (Chromium and Edge also work). `compare`
matches each route against step 2, allowing for antialiasing noise. Where over
0.1% of a view's pixels differ, a diff image (changed pixels in red over a
greyed copy) goes to `.trix-upgrade/diff/`; a changed, resized or missing view
makes the script exit non-zero.

Before step 9, trace each difference to the file in step 4's grid it came
from. The owner may accept an upstream fix; anything else is reopened and
merged again.

### 9. The choices new in 1.2.0 and since

Only for an upgrade across 1.2.0, a later release that adds a choice
(`REQUIRED_MARK` in 1.2.1), or one that changes a choice's default
(`FOCUS_RING` in 1.2.4). From 1.2.0 the optional parts of Trix are the
owner's to choose (`TRIX.md` → The owner's choices). The merge brings each
new setting in `src/consts.ts` on, so the site behaves as it did, even
`FOCUS_RING`, which Trix now recommends off; the security headers,
`wrangler.jsonc` and CI's weekly `schedule` stay as the site had them.
Nothing changes until the owner answers.

A release can also change a setting's default: `FOCUS_RING` went from `true`
to `false` in 1.2.4. An existing setting keeps the site's value, even
where its line is unchanged since `base` and the file grid above would take
`latest`'s: that line is the owner's answer, or the default the site was
built and checked with. Mention the new default in the report, with Trix's
recommendation, and change the line only on the owner's yes.

1. If `PROJECT.md` has no **Choices** section, copy `latest`'s in before
   **Sources**, and end each line with "Not asked yet, so as before the
   upgrade." If it has one, add the lines it lacks the same way.
2. Offer each choice to the owner, one at a time or as a short list: Trix's
   recommendation in a line, why, and what the site does now.
3. On an answer that differs from what the site does now, change the site to
   match: the setting's line in `src/consts.ts`, or for a file what the
   installer writes for that answer (`applyChoices`, then `wrangler.jsonc`
   and the `wrangler` devDependency in `main()`, in
   `.trix-upgrade/latest/packages/create-trix-astro/bin/create-trix-astro.js`).
   A yes to a block the site lacks takes it from `latest`'s `public/_headers`
   or `.github/workflows/ci.yml`.
4. Record each answer on its line: `Yes: <who>, <date>.` or
   `No: <who>, <date>.`, or the colour mode in backticks. A choice left
   unanswered keeps its line and goes under Still open.
5. If anything changed, run `npm run check && npm run build` again.

### 10. A restamped upgrade, committed on a yes

In this order:

1. Restamp `package.json`: set `trix.commit` to the commit you noted with
   `<tag>` in step 3, and `trix.version` to the tag's number minus its leading
   `v`. Don't touch `created`.
2. Give the owner the report, and ask whether to commit. Only on a yes, with
   `<commit>` the one you just stamped:

   ```bash
   git add -A && git commit -m "Upgrade Trix to <commit>"
   ```

   Otherwise the upgrade stays in the working tree, and the report says so.

3. Delete `.trix-upgrade/`.

## The report

Open with the base: the stamped commit, or, for an unstamped site, a plain
statement that the base was inferred. Then give these eight lists, under these
names:

| List               | What goes in it                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Answered           | Each removed prop and each choice offered in step 9, and what the owner decided.                                                 |
| Kept alive         | Components Trix removed that now live on as site copies, each with its successor.                                                |
| Kept as yours      | Overrides that stayed, and the upstream edits not taken. A **This project** section moved to `PROJECT.md` goes here.             |
| Merged             | Files changed on both sides and where each part came from, with their conflicts; tokens changed on both sides, with both values. |
| Migrated           | How many renames and moves were made in the owner's own files.                                                                   |
| Still open         | Anything not settled when the upgrade ends, such as Astro a major version behind.                                                |
| Taken from latest  | Files the owner never touched, now replaced by the new version.                                                                  |
| Visual differences | Every view the compare flagged, with the cause you traced.                                                                       |

## Using this without skill loading

Without an agent that loads skills, you lose its noticing when a task fits and
the `/trix-upgrade` call, and that is all. Every step is a git or Node command
you can type yourself. The visual check has two requirements of its own:
`sharp`, and a Chromium-family browser it runs headless. `sharp` is installed
along with Astro, so it is present on a Mac as on any other machine. The
browser is not; install Chrome, Chromium or Edge if there is none.
