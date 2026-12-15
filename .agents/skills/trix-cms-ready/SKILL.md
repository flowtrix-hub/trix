---
name: trix-cms-ready
description: >-
  An audit-and-fix pass that makes a Trix site built before 1.3.0 ready for a
  CMS: its copy turned into props that default to the live copy, the built
  output proved unchanged, CMS_READY switched on and the import guide
  written. Use when a site upgraded to 1.3.0 still has CMS_READY set to
  false, when someone wants a site made importable into a CMS or ready for
  one, or when npm run check prints CMS-ready warnings on an older site.
---

# Making an older site CMS-ready

A site built before Trix 1.3.0 wrote its copy into the markup. This pass moves
that copy into props, so an editor, an import script or a headless CMS can
fill every section, and proves with the snapshot diff that no visitor can
tell (step 5). The rules are the eleven in `TRIX.md` → CMS-ready; read them
before step 4.

The pass changes how the site is built, never what it says or how it looks.
`CMS_READY` belongs to how it is built, so switching it on is not asked. A fix
that would change what visitors meet is the owner's: recommend it, ask, and
change nothing without a yes (`TRIX.md` → The owner's choices). Copy is moved,
never rewritten: a typo stays, and fixing it is a suggestion.

## Steps

Keep to this order: each step works on what the one before it left.

### 1. Before starting

The site is on 1.3.0 or later:

```bash
node -p "JSON.parse(require('fs').readFileSync('package.json')).trix?.version ?? 'unstamped'"
grep -n "CMS_READY" src/consts.ts
```

If the version is below 1.3.0, or `src/consts.ts` doesn't set `CMS_READY`, run
`/trix-upgrade` first.

Then a clean tree, and a branch of its own:

```bash
git status --porcelain
git switch -c cms-ready
```

The first command must print nothing. If it lists anything, stop and tell the
owner: those changes are theirs to commit or set aside. Commit on the branch as
you go; merging it is the owner's.

### 2. Baseline

Before any edit:

```bash
npm run build
npm run snapshot
npm run snapshot:diff
```

`.trix/snapshot` now holds every built file. It is taken once, here, and never
again. The diff rebuilds the untouched site and must report every file
matching. If it names any, the build changes from one run to the next (a date,
a random id), and no later diff can prove anything: stop, and tell the owner
which files differ.

### 3. Audit

```bash
npm run check
npm run seo
```

`seo` reads the build step 2 made. From the two, write one list, grouped by
file:

- every CMS-ready line `check` prints, under `CMS-ready warnings` and, when
  `CMS_READY` is already `true`, under `Convention problems`: hardcoded copy,
  a `set:html` that takes a prop, a prop with no doc comment;
- each page's structure problems from `seo`: something other than a section in
  `<main>`, JSON-LD in `<body>`, an empty `alt` on content, more than one h1.

Then read every content, section and chrome component (in
`src/components/content/`, `section/` and `global/`), and every component of
the site's own that one of them imports, for the copy the check can't see, and
add it to the list:

- frontmatter `const`s and arrays whose strings reach the markup;
- strings in `{…}` that the check doesn't read: one or two words, such as
  `{["Fast", "Clear"].map(…)}`, and a string it takes for code, one compared
  with `===`, `!==`, `==` or `!=`;
- copy in attributes: `aria-label`, `alt`, `title`, `placeholder`, and a
  literal handed to a library component (`<Card heading="…">`);
- text of one or two words, such as a button label or a nav link: the check
  counts three words or more;
- content images: an imported image passed to `Img`.

Last, see the pages as a CMS will:

```bash
npm run cms:guide
```

It writes `docs/cms-import.md`, and its Known limits go on the list too. If it
stops because `docs/cms-import.md` already exists without a `## Notes` heading,
that file is a guide someone wrote by hand: move its text under a `## Notes`
heading at the end, and run it again. Delete the file only on the owner's yes.

### 4. Convert

One component at a time, down the list, by rules 1 to 8 and 11 in `TRIX.md` →
CMS-ready:

- Each default is the live copy character for character, so the built HTML
  doesn't move: every meaningful space kept, and an entity written as the
  character it stands for (`&nbsp;` as `\u00a0`), since a prop's text is
  escaped.
- A frontmatter array becomes the array prop's default; an imported image
  becomes the default of an image prop, its `alt` beside it.
- Loose markup on a page moves into a section component that prints the same
  HTML, so the page holds only sections.
- JSON-LD moves to the layout's `schema`.
- A view that several routes draw takes the page id rule 11 names, each route
  passing its own. The guide's Known limits (step 3) name each such view.
- A collection page (`[slug].astro`) moves its markup into a content block
  whose props are its entry's fields, modelled on the
  `src/components/content/<Name>Entry.astro` that the CMS scaffold writes
  (`scripts/cms/write.ts --scaffold`). Those props take their values from
  `entry.data`, so the only defaults to prove are the page's own fixed text,
  such as a back link's label.
- The site's own `Nav` and `Footer` copy moves into their props. Convert them
  last: an escape in them (step 5) marks every page.
- Decoration stays in code. A mock-up that isn't marked yet, with words in its
  HTML and no `aria-hidden`, is a question for the owner (step 6): Trix
  recommends `aria-hidden`, or `role="img"` with a label prop.

Fixing rules 9 and 10 (a count written into a script, a visual sized to the
copy) changes a script or CSS, which step 5 can't prove. List what breaks them
under `PROJECT.md` → Still open, for a pass of its own checked like a CSS fold
(step 6).

Run step 5 after each component: a difference is easiest to trace while one
file has changed.

Many components can go in parallel. Split them into groups, one agent per
group, each in its own copy of the repository (a git worktree) with step 2's
snapshot copied into its `.trix/snapshot`, each proving its own diff. Merge
the groups one at a time, and run step 5 after each merge.

### 5. Prove

```bash
npm run snapshot:diff
```

Every file must be identical but for three kinds of difference, which stay:

- **Escaping.** Astro escapes a prop's text, so a `'`, `"`, `&`, `<` or `>`
  the markup wrote plain prints as `&#39;`, `&quot;`, `&amp;`, `&lt;` or
  `&gt;`, and an entity the markup spelled out (`&nbsp;`, `&mdash;`) prints as
  its character. The page says the same thing.
- **A structure fix** that moved an element without changing it: JSON-LD into
  the head, a `<script>` into its section's root. A wrapper retagged or added
  as a `<section>`, its attributes and content unchanged, counts too (a
  `<div>` or `<header>` in `<main>`, a block whose root is a `<div>`, a page's
  `Modal` moved into a block), once a grep of `src/` finds no CSS or script
  that selects the old tag, or the new one, by itself or through a parent
  (`div`, `section`, `.x > div`, `section > div`, `:first-of-type`,
  `querySelector("section")`). If one does, the change is a question for the
  owner (step 6).
- **A change the owner chose** in step 6, such as an added `aria-hidden`.

A file under "Same page after parsing" parses to the same document: it differs
only in how the HTML is written, such as escaping (`'` against `&#39;`),
attribute quoting or optional tags. Check it by eye and note it; every file
under `changed:` is a real difference and must be explained or fixed.

For every file the diff names, on the list below or not, print the words that
changed. The built HTML is one long line, so a plain word diff prints the
whole page:

```bash
git diff --no-index --word-diff=porcelain .trix/snapshot/<file> dist/<file> | sed -n '/^@@/,$p' | grep -E '^[-+]'
```

An `added:` line and a `removed:` line together are a script bundle renamed
when its script moved. Run the same command on the removed file in
`.trix/snapshot` and the added one in `dist`: it prints nothing when they hold
the same code, and the pages that load it then differ only in its `src`. A
file added or removed alone is a difference like any other.

Any other difference means the conversion changed what the site prints, nearly
always a default that isn't the live copy. Fix the default and run the diff
again. Never take the snapshot again to make the diff pass, and never restore
a byte with `set:html`.

Keep a list of the files whose diff holds only those kinds, each with what it
holds. A file stays on it only while its diff holds nothing more.

### 6. Switch on

Set `CMS_READY` to `true` in `src/consts.ts`, then:

```bash
npm run check
npm run build
npm run seo
```

All three pass. A `check` failure (hardcoded copy, a prop with no doc comment, a
`set:html` that takes a prop) and an `seo` failure whose fix changes nothing
visitors meet (something other than a section in `<main>`, JSON-LD in `<body>`)
are what step 4 missed: go back, fix it and prove it.

Repeated-CSS lines may stay, since they have no bearing on an import. Compare
the rules of each, as `/trix-build` says, and never rename a class to silence
one. A look-alike stays as it is. A true copy of a badge, tag or section header
belongs in `Badge`, `Tag` or `SectionHeader`. True copies, those included, go
under `PROJECT.md` → Still open, for a fold of their own: a fold changes the
CSS, which the snapshot can't prove, so it is checked by `npm run build` and a
screenshot comparison before and after
(`.agents/skills/trix-upgrade/visual-check.mjs`).

Where passing would change what visitors meet, such as two h1s, an empty `alt`
on content or a mock-up to mark (step 4), ask the owner: what Trix
recommends, in a line why, and what no keeps.

- **Yes:** make the change, write the answer, who gave it and the date under
  `PROJECT.md` → Decisions, add its files to step 5's list with the change,
  run step 5, then this step again.
- **The owner keeps it:** `CMS_READY` goes back to `false`, `PROJECT.md` →
  Decisions records what was kept and why, and step 8 is skipped.
- **No answer, or working unattended:** `CMS_READY` goes back to `false`, the
  question goes under `PROJECT.md` → Still open and nowhere else, and step 8
  is skipped.

### 7. Guide

```bash
npm run cms:guide
```

Under `## Notes` in `docs/cms-import.md`, write what the generator can't see:
how a CMS should treat each Known limits line, text a script writes, a form's
fixed fields. Each run keeps Notes word for word. Then format the file, which
CI checks:

```bash
npx prettier --write docs/cms-import.md
```

### 8. Record

Add one dated line to `PROJECT.md` → Decisions, in this shape:

```md
- <date> — Import-ready: `docs/cms-import.md` maps the site for a CMS. Every
  page holds only sections, each with one root. Every section, the nav and
  the footer get their visible text and content images from optional props,
  each defaulting to what the site shows now, and each list of repeated items
  is one array. The build is the one from before, byte for byte, and
  decoration stays in code. `CMS_READY` is `true`.
```

Where step 5's list holds any file, the line names those files and their causes
in place of "byte for byte". A cause every page shares, such as an escape in
the footer, is named once: "every page: the footer's apostrophe".

### 9. Report

- **Converted:** each component, with the props it gained.
- **Stays in code:** decoration, and anything else left out of the props, each
  with its reason.
- **Kept differences:** each file on step 5's list, with its cause; a cause
  every page shares is named once.
- **Still open:** true CSS copies, what breaks rules 9 and 10, unanswered
  questions, and Known limits the Notes don't settle. Say whether `CMS_READY`
  ended `true` or `false`, and why.

## Using this without skill loading

Every step is a git command or an npm script; read this file and run them in
order.
