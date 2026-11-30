---
name: trix-scaling-graphic
description: >-
  Builds a fixed-ratio artboard whose children are sized in cqw, so the whole
  visual shrinks and grows without distorting while each piece stays a live
  element that can be themed, replaced or moved. Use it when a drawing laid out
  in HTML and CSS (a diagram, badge, illustration or device mockup) has to keep
  its shape at every width.
---

# Drawings that resize as a unit

## Worked example

A panel with a label, taken from a 1200 × 800 Figma frame. The panel sits 144px
down and 72px in, is 480px wide, has 36px of padding and a 24px radius, and is
nudged 24px down; the label is set at 48px. Divided by 1200 and multiplied by
100:

```css
.diagram {
  aspect-ratio: 3 / 2;
  container-type: inline-size;
  position: relative;
}
.diagram_panel {
  position: absolute;
  inset: 12cqw auto auto 6cqw;
  width: 40cqw;
  padding: 3cqw;
  border-radius: 2cqw;
  translate: 0 2cqw;
}
.diagram_label {
  font-size: 4cqw;
}
```

What the browser computed, at two artboard widths:

| Declared            | Artboard 1000px | Artboard 500px |
| ------------------- | --------------- | -------------- |
| `12cqw` top inset   | 120px           | 60px           |
| `40cqw` panel width | 400px           | 200px          |
| `3cqw` padding      | 30px            | 15px           |
| `2cqw` radius       | 20px            | 10px           |
| `2cqw` translate    | 20px            | 10px           |
| `4cqw` label size   | 40px            | 20px           |

Between the two columns every value scales by the same factor, so the 500px
version is the 1000px drawing at a smaller size.

## The artboard

Give the outer element two declarations:

- `aspect-ratio`, copied from the Figma frame and reduced to lowest terms (a
  1200 × 800 frame is `3 / 2`);
- `container-type: inline-size`.

From then on `1cqw` inside it is one hundredth of the artboard's width, and its
height follows the width through the ratio.

Every length inside the artboard is in `cqw`, whatever it sizes: text, the space
between and within parts, corners, strokes, positions, shadows and movement.

### Converting design values

Work from the design's pixels straight to `cqw`, with no rem step between. The
frame's ratio is fixed, so each value takes one conversion:

```
cqw = (design px ÷ Figma frame px) × 100
```

A 36px gap in a 1200px-wide frame: 36 ÷ 1200 × 100 = `3cqw`.

### Counting in a local unit

For lengths in whole steps, declare `--_u: 1cqw` for the artboard and multiply
it:

```css
.diagram {
  --_u: 1cqw;
}
.diagram_panel {
  padding: calc(var(--_u) * 3);
}
```

Each multiplier is a whole step of the design's grid. In Chrome,
`calc(var(--_u) * 3)` on a part inside a 1000px artboard, in a 1200px window,
came to 30px: 3% of the artboard, not of the window.

### Motion and photos

- Animate transforms and colour, never a layout property. A part moves by a
  `translate` in `cqw`.
- A photo sits in a box sized in `cqw` and fills it with `width: 100%`,
  `height: 100%` and `object-fit: cover`.

## When it goes wrong

| Symptom                                                                                                                        | Cause                                                                                                                | Fix                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| The artboard's own radius is 36px where 18px was meant: an artboard 600px wide in a 1200px window, given `border-radius: 3cqw` | In the artboard's own rules, `1cqw` is 1% of the next container out, or of the viewport when there is none           | Move the artboard's radius, border or shadow onto a child that fills it, or give it in `%` or `rem`; `cqw` belongs only below the artboard |
| A part inside the panel is 34px where 100px was meant: `10cqw`, in the example at 1000px                                       | The panel was given `container-type`, so the part reads the panel's content box, 400px less two 30px paddings: 340px | Take `container-type` off the panel. Keep it on a part only if that part's children should follow its width                                |
| A part follows the window instead of the drawing: `4cqw` is 48px in a 1200px window                                            | The part is outside the artboard; with no container above it, `cqw` resolves against the small viewport              | Move the part inside the artboard                                                                                                          |

## Limits

- Short labels may be set in `cqw`; running copy stays outside the artboard.
  Copy that has to sit inside gets a floor: `font-size: max(0.875rem, 3cqw)`.
- Hairlines use `--border-width`, unscaled.
- A drawing nobody will replace, recolour or animate gains nothing from this.
  Export it and place it with `<Img>`.
