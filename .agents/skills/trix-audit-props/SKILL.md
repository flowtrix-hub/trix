---
name: trix-audit-props
description: >-
  Runs audit-props.mjs over src/components and prints where components
  disagree: prop pairs declared in opposite orders, the render prop out of
  place or worded differently, tooltips (doc comments) of the wrong shape or
  missing, and props unpacked out of order. Use it before a release. It also
  answers questions about prop order, tooltip wording, or how far the
  components agree with each other.
---

# Prop audit

`audit-props.mjs` reads the props of every component and prints the places
where the library disagrees with itself. It writes nothing back.

## Command and options

```bash
node .agents/skills/trix-audit-props/audit-props.mjs
node .agents/skills/trix-audit-props/audit-props.mjs src/components --json
```

- `src/components` is audited unless a different folder is passed straight
  after the script's path, as on the second line. No other position is read as
  a folder.
- `--json` prints the same findings as JSON, leaving out the notes and the list
  of unions. It exits 0 whatever it finds, so a caller reads the arrays. The
  text report exits non-zero when anything turns up.
- Run it before a release.

## The five checks

| Check             | What it flags                                                                                                                                                                                                 | What to do about it                                                                                                                                                                      | Fixed without asking          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `render`          | A `render` tooltip worded otherwise than the one under Tooltips that pass; a `render` not declared first; no `render` at all.                                                                                 | Add `render`, move it to the top, or replace its tooltip.                                                                                                                                | No                            |
| Pair order        | Any two props that occur together are meant to share an order. Flagged: files declaring a pair the opposite way from most files that have both. A one-to-one tie is never reported.                           | Settle which order suits the library, then reorder (see An order conflict below).                                                                                                        | No                            |
| Tooltip form      | Only the shape of a tooltip, not its content. Three tests: an option list in the form ``- `value` — description``; `(default)` marking a single default; a `number` prop with none of `@min`, `@max`, `@int`. | Describe the choice and leave its values to the type. Write a single default as ``Defaults to `x`.`` Bound a `number` with the tags, as `Col` does: `@min 1` and `@max 12`, with `@int`. | Only a `number` with no bound |
| Missing tooltips  | Props shown in editor suggestions with no tooltip. `class` needs none.                                                                                                                                        | Write the tooltip.                                                                                                                                                                       | Yes                           |
| Destructure order | `const { … } = Astro.props` unpacking names in an order unlike their declaration.                                                                                                                             | Unpack in declaration order.                                                                                                                                                             | Yes                           |

In content, section and chrome components an undocumented prop also fails
`npm run check` (while `CMS_READY` is on), through the same reader.

## Tooltips that pass

A tooltip names no value; the values live in the type. A prop offering a choice
of values says what the choice is about:

- "How the panel enters the screen."
- "Which edge the caption sits against."
- "How much the button stands out from its neighbours."

The `render` tooltip is the same in every component:

```ts
/** Set `false` to output nothing. */
render?: boolean;
```

## Findings that wait for a decision

### An order conflict

Say the prop-order section prints `label before icon in 5 component(s)`, with a
single file under it, `Pill.astro`, where `icon` comes first. (The names are
invented.)

- `label` first is right: in `Pill.astro`, move `icon` below `label`, in the
  declaration and in the destructure.
- `icon` first is right: change the five files instead, and record the reason
  so nobody swaps them back later. In a site it goes under `PROJECT.md` →
  Decisions. In the Trix repository itself, whose `PROJECT.md` is the blank
  record new sites copy, it goes in the CHANGELOG entry for the change.

Either way it is a reorder, so finish as When the API changes says.

### Components split across unions

`Button`'s API is assembled from `Kind`, `Props` and `Tag`, and a dozen others
are pieced together the same way. Both order checks skip them; the text report
lists them by name and gives `Button`'s late `render` as a note.

### Naming

Names are outside the script's reach. `Button`'s `element` and `Heading`'s `tag`
pick the same thing, the tag that renders, and only the owner can say whether
one word should serve both.

## When the API changes

| Change                  | What breaks                            | What to do                                                                                                                                                               |
| ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A prop is renamed       | Every caller still using the old name. | Change every usage in the same commit. After a release, add the old and new name to the migration notes read by `/trix-upgrade`, which carry sites already on Trix over. |
| A declaration moves     | Nothing: callers pass props by name.   | Move the name in the destructure as well.                                                                                                                                |
| Any change to the props | Whatever the checks turn up.           | Run `npx astro check && npx astro build`, then the audit again.                                                                                                          |
