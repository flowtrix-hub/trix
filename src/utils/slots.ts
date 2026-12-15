import {
  type DefaultTreeAdapterTypes,
  defaultTreeAdapter,
  html as namespaces,
  parseFragment,
} from "parse5";

/** The part of `Astro.slots` this reads; any object with both methods will do. */
type Slots = {
  has: (name: string) => boolean;
  render: (name: string) => Promise<string>;
};

type Node = DefaultTreeAdapterTypes.ChildNode;
type Edit = { startOffset: number; endOffset: number; text: string };

// Slot HTML is read the way a browser reads it inside a <div>, which is what
// every component that takes a slot puts it in. A regex can't do this: it
// can't tell `<!--` or ` id=` inside an attribute value from markup, and
// cutting there turns attribute text into live attributes.
const host = defaultTreeAdapter.createElement("div", namespaces.NS.HTML, []);
const read = (html: string) =>
  parseFragment(host, html, { sourceCodeLocationInfo: true });

const isElement = (node: Node) => "tagName" in node;

function* everyNode(nodes: Node[]): Generator<Node> {
  for (const node of nodes) {
    yield node;
    if ("childNodes" in node) yield* everyNode(node.childNodes);
    if ("content" in node) yield* everyNode(node.content.childNodes);
  }
}

function edit(html: string, edits: Edit[]): string {
  let out = "";
  let from = 0;
  for (const { startOffset, endOffset, text } of edits.sort(
    (a, b) => a.startOffset - b.startOffset,
  )) {
    out += html.slice(from, startOffset) + text;
    from = endOffset;
  }
  return out + html.slice(from);
}

/**
 * `html` without its comments, taken out where a browser finds them: inside
 * a quoted attribute value, a <script> or <style> `<!--` is text, and `<!-->`,
 * `--!>`, `<?…>` and `</3…>` end or make comments too. A comment left open
 * runs to the end of `html`, as it would in the page. A comment straight
 * after a `<` stays: taken out, it would join that `<` to the text after it,
 * and a tag could form.
 */
export function withoutComments(html: string): string {
  // Every comment starts with `<!`, `<?` or `</` and something not a letter.
  if (!/<[!?]|<\/[^a-z]/i.test(html)) return html;
  return edit(
    html,
    [...everyNode(read(html).childNodes)]
      .filter((node) => node.nodeName === "#comment")
      .flatMap((node) => node.sourceCodeLocation ?? [])
      .filter(({ startOffset }) => html[startOffset - 1] !== "<")
      .map((span) => ({ ...span, text: "" })),
  );
}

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
  return withoutComments(html).trim();
}

/**
 * `html` with every element's `id` taken out and nothing else changed.
 * Marquee's copy uses it: an id must be unique on the page.
 */
export function withoutIds(html: string): string {
  if (!/id/i.test(html)) return html;
  const space = /[\t\n\f\r ]/;
  const ids = [...everyNode(read(html).childNodes)]
    .filter(isElement)
    .flatMap((node) => node.sourceCodeLocation?.attrs?.id ?? []);
  if (!ids.length) return html;
  // A second `id` on one tag has no location until the first is gone, so the
  // result is read again.
  return withoutIds(
    edit(
      html,
      ids.map(({ startOffset, endOffset: nameEnd }) => {
        // An `id=` with no value has a location that stops before the `=`.
        const endOffset =
          nameEnd +
          (/^[\t\n\f\r ]*=(?=[\t\n\f\r ]*(?:>|$))/.exec(
            html.slice(nameEnd),
          )?.[0].length ?? 0);
        const before = html[startOffset - 1];
        // What follows an id is a space, `>`, or (straight after a quoted
        // value) anything the tokenizer reads as the start of a new attribute.
        if (/^(?:[\t\n\f\r >]|$)/.test(html.slice(endOffset)))
          return space.test(before)
            ? // ` id="x"` goes with its space.
              { startOffset: startOffset - 1, endOffset, text: "" }
            : // `<p/id=x>` keeps a space, or `<p/>` would close itself.
              { startOffset, endOffset, text: " " };
        // `id="x"/>`: the `/` that follows does the separating.
        if (html[endOffset] === "/")
          return { startOffset, endOffset, text: "" };
        // `a id="x"=b`, `a="1"id="x"b`: a `/` reads like the missing space
        // wherever it lands, and keeps `=b` from becoming a's value.
        return { startOffset, endOffset, text: "/" };
      }),
    ),
  );
}

// A tree as text, namespaces included: two read the same only when a browser
// builds the same elements, attributes and text from them.
const shape = (nodes: Node[]): string =>
  nodes
    .map((node) =>
      "tagName" in node
        ? `<${node.namespaceURI} ${node.tagName} ${JSON.stringify(node.attrs)}>${shape(
            "content" in node ? node.content.childNodes : node.childNodes,
          )}</>`
        : JSON.stringify(
            "value" in node
              ? node.value
              : "data" in node
                ? `<!--${node.data}-->`
                : "",
          ),
    )
    .join("");

/**
 * Each element at the top of an HTML string, as its own HTML, in order, read
 * the way a browser reads it. Text between them is dropped. Tabs makes a
 * panel of each element in its default slot, Slider a slide, and Marquee
 * counts them.
 *
 * Each one is cut from `html` as written, and kept only if, read on its own,
 * it builds exactly what the browser built from the whole slot. Misnested
 * tags can make those differ (`<p><b></p><div>…` rebuilds the `<b>` inside
 * the div), and in an <svg> or <math> the difference can turn text into a
 * live element, so such an element is left out, with a warning.
 */
export function topElements(html: string): string[] {
  const nodes = read(html).childNodes;
  const starts = nodes.flatMap(
    (node) => node.sourceCodeLocation?.startOffset ?? [],
  );
  return nodes.filter(isElement).flatMap((node) => {
    const at = node.sourceCodeLocation;
    if (!at) return []; // made up by the parser, like the <p> for a stray </p>
    const opened = at.startTag?.endOffset ?? at.endOffset;
    // With nothing after it, an element without its end tag is still open at
    // the end of the slot, and runs to it. The parser's own end falls short
    // there for a <script>, <style> or <template>.
    const end =
      at.endTag || starts.some((start) => start >= opened)
        ? at.endOffset
        : html.length;
    const element = html.slice(at.startOffset, end);
    const alone = read(element).childNodes.filter(isElement);
    if (alone.length === 1 && shape(alone) === shape([node])) return [element];
    console.warn(
      `[trix] Left out of a slot, because it reads differently on its own: ${element.slice(0, 80)}`,
    );
    return [];
  });
}

/**
 * Whether `html` holds an `<input>` of `type="file"`. Form stops the build on
 * one under `send="json"`. It is here, not in `form.ts`, which the browser
 * bundles: this one reads with parse5.
 */
export function hasFileInput(html: string): boolean {
  return [...everyNode(read(html).childNodes)].some(
    (node) =>
      "tagName" in node &&
      node.tagName === "input" &&
      node.attrs.some(
        (attr) => attr.name === "type" && attr.value.toLowerCase() === "file",
      ),
  );
}
