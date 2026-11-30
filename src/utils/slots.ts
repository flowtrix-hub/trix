/** The part of `Astro.slots` this reads; any object with both methods will do. */
type Slots = {
  has: (name: string) => boolean;
  render: (name: string) => Promise<string>;
};

// From an opening marker to the nearest closing one, across line breaks. It
// matches text, not markup, so nesting isn't understood: `<!-- a <!-- b -->
// c -->` leaves ` c -->` behind, and comments inside a <script>, <style> or
// <pre> in the slot go too.
const htmlComment = /<!--.*?-->/gs;

/**
 * What a slot renders to, every comment taken out and both ends trimmed.
 * A slot that is missing, empty or nothing but comments gives `""`, so
 * the result doubles as the test for whether a slot was filled — the test
 * `Astro.slots.has` gets wrong, since it counts a comment as content. Button,
 * NavLink and each form, interactive, typography or wrapper component that
 * takes a slot pass the result to `set:html`.
 */
export async function slotContent(
  slots: Slots,
  name = "default",
): Promise<string> {
  const html = slots.has(name) ? await slots.render(name) : "";
  return html.replaceAll(htmlComment, "").trim();
}

// Elements that have no closing tag.
const voidElements = new Set(
  "area base br col embed hr img input link meta param source track wbr".split(
    " ",
  ),
);

// An opening or closing tag. A quoted attribute value may hold a `>`.
const tag = /<(\/?)([a-z][^\s/>]*)(?:"[^"]*"|'[^']*'|[^"'>])*>/gi;

/**
 * Each element at the top of an HTML string, as its own HTML, in order. Text
 * between them is dropped. Tabs makes a panel of each element in its default
 * slot, and Slider a slide.
 */
export function topElements(html: string): string[] {
  const elements: string[] = [];
  let depth = 0;
  let start = 0;
  // ponytail: counts tags rather than parsing, so a `<` in an inline script's
  // code throws the count off; reach for a real parser if a slot needs one.
  for (const { 0: text, 1: closing, 2: name, index } of html.matchAll(tag)) {
    const end = index + text.length;
    if (closing) {
      if (depth > 0 && --depth === 0) elements.push(html.slice(start, end));
      continue;
    }
    if (depth === 0) start = index;
    if (voidElements.has(name.toLowerCase()) || text.endsWith("/>")) {
      if (depth === 0) elements.push(html.slice(start, end));
    } else depth++;
  }
  return elements;
}
