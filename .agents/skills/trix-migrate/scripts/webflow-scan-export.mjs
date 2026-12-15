#!/usr/bin/env node
/**
 * Takes stock of an unzipped Webflow code export before a migration.
 *
 * An export carries all the markup and none of the wiring behind it. A
 * `w-dyn-list` shows that some collection filled a list but never which one;
 * a `data-w-id` flags an animated element whose timeline is locked away in
 * webflow.js. This reports what the files hold, says plainly where they fall
 * silent, and prints the ID of the site and of every page, so a question to
 * the Webflow MCP can aim at one record rather than hunt for it.
 *
 *   node .agents/skills/trix-migrate/scripts/webflow-scan-export.mjs <export-dir> [--json]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";

// Matched by name: a hosted copy may end in .txt rather than .js.
const LIBRARY_NAMES = [
  "swiper",
  "gsap",
  "threejs",
  "three.min",
  "lenis",
  "splide",
  "barba",
  "lottie",
  "jquery",
];
const ECOMMERCE =
  "— ecommerce, with no Trix equivalent: scope it before migrating";
// Widget markup is regular enough to map straight onto a Trix component.
const WIDGET_TARGETS = new Map([
  ["w-slider", "interactive/Slider.astro"],
  ["w-tabs", "interactive/Tabs.astro"],
  ["w-dropdown", "interactive/Dropdown.astro"],
  ["w-nav", "global/Nav.astro"],
  ["w-form", "form/Form.astro"],
  ["w-richtext", "typography/RichText.astro"],
  [
    "w-lightbox",
    "media/Img.astro lightbox; a set that steps: rebuild it on Modal",
  ],
  ["w-commerce", ECOMMERCE],
  ["w-checkout", ECOMMERCE],
]);
// Page and form plumbing; component props are read on their own.
const PLUMBING = new Set([
  "data-wf-site",
  "data-wf-page",
  "data-wf-page-id",
  "data-wf-element-id",
  "data-wf-user-form-type",
]);
// Tags that never hold anything, so they can neither open nor close a block.
const EMPTY_TAGS = new Set(
  "img br hr input meta link source path circle use".split(" "),
);
const U_ATTRIBUTES =
  /(?<!\w)(?<name>data-(?:xsmall-columns|small-columns|medium-columns|large-columns|trigger|button|hide-from|code-move|number))=/g;

const dict = () => Object.create(null);
const bump = (counts, key) => {
  counts[key] = (counts[key] ?? 0) + 1;
};
const occurrences = (text, pattern) => text.match(pattern)?.length ?? 0;
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);
const mostFirst = ([, x], [, y]) => y - x;
const addOnce = (list, item) => {
  if (!list.includes(item)) list.push(item);
};
const groupsOf = (text, pattern) =>
  Array.from(text.matchAll(pattern), (match) => match.groups);

// One attribute from a tag's attribute text, by its whole name, however it is quoted.
function attr(attributes, name) {
  const pairs = attributes.matchAll(
    /(?<key>[^\s"'=<>/]+)(?:\s*=\s*(?:"(?<dq>[^"]*)"|'(?<sq>[^']*)'|(?<bare>[^\s>]+)))?/g,
  );
  for (const { groups } of pairs) {
    if (groups.key.toLowerCase() === name) {
      return groups.dq ?? groups.sq ?? groups.bare ?? "";
    }
  }
}

function listPages(root, folder = root) {
  return readdirSync(folder)
    .sort()
    .flatMap((name) => {
      const path = join(folder, name);
      if (statSync(path).isDirectory()) return listPages(root, path);
      return name.endsWith(".html") ? [relative(root, path)] : [];
    });
}

// Webflow has no shared layout: every page carries its own nav and footer.
// Cutting each body into its top-level blocks lets the ones that repeat
// across the site show up. Most pages wrap everything in one outer div, so a
// block holding nearly the whole level is stepped into, at most twice.
function blocksOf(html, steps) {
  const blocks = [];
  let depth = 0;
  let start = null;
  for (const tag of html.matchAll(
    /<(?<slash>\/?)(?<name>[a-z][\w-]*)(?<rest>[^>]*)>/gi,
  )) {
    const { slash, name, rest } = tag.groups;
    if (EMPTY_TAGS.has(name.toLowerCase()) || rest.endsWith("/")) continue;
    if (slash === "") {
      if (depth === 0) start = { tag, name, rest };
      depth += 1;
      continue;
    }
    depth -= 1;
    if (depth !== 0 || start === null) continue;
    const first = attr(start.rest, "class")?.trim().split(/\s+/)[0];
    blocks.push({
      label: first ? `${start.name}.${first}` : start.name,
      text: html.slice(start.tag.index, tag.index + tag[0].length),
      inner: html.slice(start.tag.index + start.tag[0].length, tag.index),
    });
    start = null;
  }
  if (steps === 0) return blocks;
  const level = sum(blocks.map((block) => block.text.length));
  const at = blocks.findIndex(
    ({ text }) => text.length > level * 0.8 && text.length > 4000,
  );
  if (at === -1) return blocks;
  const wrapper = blocks[at];
  return [
    ...blocks.slice(0, at),
    { ...wrapper, label: `${wrapper.label} (wrapper)` },
    ...blocksOf(wrapper.inner, steps - 1),
    ...blocks.slice(at + 1),
  ];
}

const [folder, ...options] = process.argv.slice(2);
if (!folder) {
  console.error("usage: webflow-scan-export.mjs <export-dir> [--json]");
  process.exit(1);
}

let pagePaths;
try {
  pagePaths = listPages(folder);
} catch (error) {
  console.error(
    `Can't read ${folder} as a folder (${error.code ?? error.message}). Give the path of the unzipped export.`,
  );
  process.exit(1);
}
if (pagePaths.length === 0) {
  console.error(`No .html file in ${folder}. Is it the unzipped export?`);
  process.exit(1);
}

const inventory = {
  siteId: null,
  pages: [],
  dynamicLists: [],
  forms: [],
  interactions: [],
  widgets: dict(),
  components: dict(),
  variantInstances: dict(),
  componentMarkers: dict(),
  utilityClasses: dict(),
  utilityAttrs: dict(),
  libraries: dict(),
  chrome: dict(),
  breakpoints: dict(),
  embeds: [],
  externalScripts: dict(),
};

for (const page of pagePaths) {
  const html = readFileSync(join(folder, page), "utf8");

  const site = /data-wf-site="(?<id>[^"]*)"/.exec(html);
  if (site) inventory.siteId = site.groups.id;
  // A detail_ page is the collection's template; the item it shows is only a sample.
  const template = /^detail_(?<slug>[a-z0-9-]+)\.html$/.exec(basename(page))
    ?.groups.slug;
  inventory.pages.push({
    page,
    route: template
      ? `/${template}/[slug]`
      : "/" + page.replace(/index\.html$/, "").replace(/\.html$/, ""),
    pageId: /data-wf-page="(?<id>[^"]*)"/.exec(html)?.groups.id ?? null,
    template: template ?? null,
    bytes: html.length,
  });

  const classAttributes = groupsOf(html, /\sclass="(?<value>[^"]*)"/g).map(
    ({ value }) => value,
  );
  const classes = classAttributes.flatMap((value) =>
    value.split(/\s+/).filter(Boolean),
  );

  const listCount = classAttributes.filter((value) =>
    /(?<!\w)w-dyn-list(?!\w)/.test(value),
  ).length;
  if (listCount > 0) {
    inventory.dynamicLists.push({
      page,
      lists: listCount,
      renderedItems: occurrences(html, /(?<!\w)w-dyn-item(?!\w)/g),
      hasEmptyState: /(?<!\w)w-dyn-empty(?!\w)/.test(html),
      unknown:
        "missing from the export: the source collection, its filter and its sort order",
    });
  }

  for (const form of groupsOf(
    html,
    /<form(?=\W)(?<opening>[^>]*)>(?<body>.*?)<\/form>/gs,
  )) {
    const fields = groupsOf(
      form.body,
      /<(?<tag>input|select|textarea)(?=\W)(?<rest>[^>]*)>/g,
    )
      .map(({ tag, rest }) => ({
        tag,
        type: attr(rest, "type") ?? tag,
        name: attr(rest, "name") ?? attr(rest, "data-name") ?? null,
        required: attr(rest, "required") !== undefined,
      }))
      .filter(({ type }) => type !== "submit");
    inventory.forms.push({
      page,
      name:
        attr(form.opening, "data-name") ??
        attr(form.opening, "name") ??
        "(unnamed)",
      method: attr(form.opening, "method") ?? "get",
      action: attr(form.opening, "action") ?? null,
      fields,
      unknown:
        "Webflow handled submissions itself, so the export doesn't say where they went",
    });
  }

  const animated = occurrences(html, /data-w-id="/g);
  if (animated > 0) {
    inventory.interactions.push({ page, animatedElements: animated });
  }

  // data-wf--<name>--<prop>="<value>": one tally per name, prop and value.
  for (const { name, prop, value } of groupsOf(
    html,
    /data-wf--(?<name>[a-z0-9-]+)--(?<prop>[a-z0-9-]+)="(?<value>[^"]*)"/g,
  )) {
    inventory.components[name] ??= { props: dict(), instances: 0 };
    const component = inventory.components[name];
    component.props[prop] ??= dict();
    bump(component.props[prop], value);
    component.instances += 1;
  }

  // Each class marks an instance off its default; the id names nothing.
  const variantClasses = occurrences(html, /(?<!\w)w-variant-[0-9a-f-]{8,}/g);
  if (variantClasses > 0) inventory.variantInstances[page] = variantClasses;

  for (const { name, value } of groupsOf(
    html,
    /(?<name>data-wf-[a-z-]+)="(?<value>[^"]*)"/g,
  )) {
    if (PLUMBING.has(name) || name.startsWith("data-wf--")) continue;
    inventory.componentMarkers[name] ??= dict();
    bump(inventory.componentMarkers[name], value);
  }

  for (const name of classes.filter((token) => /^u-[a-z0-9-]+$/.test(token))) {
    bump(inventory.utilityClasses, name);
  }
  for (const { name } of groupsOf(html, U_ATTRIBUTES)) {
    bump(inventory.utilityAttrs, name);
  }

  const sources = groupsOf(html, /<script[^>]+src="(?<src>[^"]+)"/g).map(
    ({ src }) => src,
  );
  const inline = groupsOf(html, /<script\b[^>]*>(?<code>.*?)<\/script>/gs).map(
    ({ code }) => code,
  );
  const scriptText = sources.concat(inline).join("\n").toLowerCase();
  for (const library of LIBRARY_NAMES.filter((name) =>
    scriptText.includes(name),
  )) {
    inventory.libraries[library] ??= [];
    inventory.libraries[library].push(page);
  }

  for (const name of new Set(classes)) {
    for (const [widget, target] of WIDGET_TARGETS) {
      if (name !== widget && !name.startsWith(`${widget}-`)) continue;
      inventory.widgets[widget] ??= { pages: [], target };
      addOnce(inventory.widgets[widget].pages, page);
    }
  }

  const body = /<body\b[^>]*>(?<inside>.*?)<\/body>/is.exec(html)?.groups
    .inside;
  for (const block of blocksOf(body ?? "", 2)) {
    const text = block.text.replace(/\s+/g, " ").trim();
    inventory.chrome[block.label] ??= {
      name: block.label,
      pages: [],
      bytes: 0,
      variants: new Set(),
    };
    const entry = inventory.chrome[block.label];
    addOnce(entry.pages, page);
    entry.bytes = Math.max(entry.bytes, text.length);
    entry.variants.add(text);
  }

  // Stored as the min-width that takes over where the old max-width stopped.
  for (const { prelude } of groupsOf(html, /@media(?<prelude>[^{]*)\{/g)) {
    const query =
      /\(\s*(?<form>width\s*<|max-width:)\s*(?<size>[\d.]+)(?<unit>em|rem|px)\s*\)/.exec(
        prelude,
      )?.groups;
    if (!query) continue;
    let size = parseFloat(query.size);
    if (query.unit === "px") {
      size = (query.form === "max-width:" ? size + 1 : size) / 16;
    }
    bump(inventory.breakpoints, String(size));
  }

  const embedCount = classes.filter((name) => name === "w-embed").length;
  if (embedCount > 0) inventory.embeds.push({ page, embeds: embedCount });

  // Only addresses with a scheme or a leading // leave the site.
  for (const source of sources.filter((src) =>
    /^([a-z][a-z\d+.-]*:|\/\/)/i.test(src),
  )) {
    bump(inventory.externalScripts, source);
  }
}

if (options.includes("--json")) {
  const json = JSON.stringify(
    inventory,
    (key, value) => (value instanceof Set ? value.size : value),
    2,
  );
  process.stdout.write(`${json}\n`);
} else {
  process.stdout.write(`${textReport().join("\n")}\n`);
}

function textReport() {
  const pageTotal = inventory.pages.length;
  const out = [];
  const left = (value, width) => String(value).padEnd(width);
  const right = (value, width) => String(value).padStart(width);
  // A heading, then its rows; with no rows, the fallback row, or nothing when there is none.
  function section(title, rows, fallback) {
    if (rows.length === 0 && fallback === undefined) return;
    out.push("", title, ...(rows.length > 0 ? rows : [fallback]));
  }

  out.push(
    `${pageTotal} page(s) in ${folder}`,
    inventory.siteId
      ? `Site ID ${inventory.siteId}: every Webflow MCP request takes it.`
      : "No site ID in these pages: list_sites on the Webflow MCP finds it.",
    "─".repeat(64),
  );

  section(
    "PAGES — a page ID is what get_page_metadata asks for",
    inventory.pages.map(
      (entry) =>
        `  ${left(entry.route, 24)} ${left(entry.page, 24)} ${entry.pageId ?? "(no id)"}`,
    ),
  );

  section(
    "WIDGETS — Webflow markup Trix already has a component for",
    Object.entries(inventory.widgets).map(
      ([widget, entry]) =>
        `  ${left(widget, 14)} ${right(entry.pages.length, 3)} page(s)  →  ${entry.target}`,
    ),
    "  none",
  );

  section(
    "COLLECTION LISTS — the binding is lost; the MCP names the collection",
    inventory.dynamicLists.map(
      (entry) =>
        `  ${left(entry.page, 28)} ${entry.lists} list(s), ${entry.renderedItems} rendered item(s)` +
        (entry.hasEmptyState ? ", has empty state" : ""),
    ),
    "  none",
  );

  section(
    "FORMS — the fields came across, the submit target did not",
    inventory.forms.map((form) => {
      const names = form.fields
        .map((field) => (field.name ?? "—") + (field.required ? "*" : ""))
        .join(", ");
      return `  ${left(form.page, 28)} "${form.name}" ${form.method.toUpperCase()} — ${form.fields.length} field(s): ${names}`;
    }),
    "  none",
  );

  section(
    "INTERACTIONS — elements marked; their animation steps never left Webflow",
    inventory.interactions.map(
      (entry) =>
        `  ${left(entry.page, 28)} ${entry.animatedElements} animated element(s)`,
    ),
    "  none",
  );

  const queries = Object.keys(inventory.breakpoints)
    .sort((x, y) => x - y)
    .map(
      (rem) =>
        `    @media (width >= ${rem}rem)   ${right(rem * 16, 5)}px   (${inventory.breakpoints[rem]} rule(s))`,
    );
  if (queries.length > 0) {
    section("BREAKPOINTS — the widths at which the old layout changes", [
      "  The source queries are max-width, working from desktop down.",
      "  Each row is turned round to the min-width form Trix writes, mobile up.",
      ...queries,
      "  Trix ships 30rem, 48rem and 62rem as --breakpoint-small, --breakpoint-medium and --breakpoint-large in src/styles/tokens.css.",
      "  Inside @media a custom property is out of reach, hence the literal rem in each query.",
      "  To reflow where the original did, change the tokens and those typed values together; npm run check flags any query off the tokens.",
    ]);
  }

  const repeated = Object.values(inventory.chrome)
    .filter(
      (entry) =>
        entry.pages.length >= Math.max(2, pageTotal * 0.5) && entry.bytes > 200,
    )
    .sort((x, y) => y.bytes - x.bytes)
    .map((entry) => {
      const size = right((entry.bytes / 1024).toFixed(1), 6);
      const count = entry.variants.size;
      const versions =
        count === 1 ? "identical" : `${count} — differs per page`;
      return `  ${left(entry.name, 28)} ${right(entry.pages.length, 3)}/${pageTotal}  ${size} KB  ${versions}`;
    });
  if (repeated.length > 0) {
    section(
      "SITE CHROME — blocks most pages carry, which the layout should hold once",
      [
        `${left("  BLOCK", 32)}PAGES   SIZE      VERSIONS`,
        ...repeated,
        "",
        "  identical — nav, footer or fixed furniture: write it once, in global/Nav,",
        "  global/Footer or BaseLayout.",
        "  differs per page — often an outer shell around the content: BaseLayout",
        "  takes the shell, and each page fills its <slot />.",
      ],
    );
  }

  section(
    "COLLECTION TEMPLATES — each turns into a dynamic route",
    inventory.pages
      .filter((entry) => entry.template !== null)
      .map((entry) => `  ${left(entry.page, 42)} → ${entry.route}`),
  );

  const componentRows = [];
  for (const [name, component] of Object.entries(inventory.components).sort(
    ([, x], [, y]) => y.instances - x.instances,
  )) {
    componentRows.push(`  ${name}  (${component.instances} instance(s))`);
    for (const [prop, values] of Object.entries(component.props)) {
      const tallies = Object.entries(values)
        .sort(mostFirst)
        .map(([value, n]) => `${value || "(empty)"} ×${n}`);
      componentRows.push(`      ${prop}: ${tallies.join(", ")}`);
    }
  }
  const noComponents = "  none — the MCP can say which components the site has";
  const variantCounts = Object.values(inventory.variantInstances);
  if (variantCounts.length > 0) {
    if (componentRows.length === 0) componentRows.push(noComponents);
    componentRows.push(
      `  plus ${sum(variantCounts)} w-variant-* class(es) across ${variantCounts.length} page(s) —`,
      "  those carry ids only, never names; list_components looks them up when one matters.",
    );
  }
  section(
    "COMPONENTS — per data-wf--<name>--<prop>, the values used and how often",
    componentRows,
    noComponents,
  );

  const ranked = ([name, n]) => `      ${left(name, 26)} ×${n}`;
  const utilityRanking = Object.entries(inventory.utilityClasses).sort(
    mostFirst,
  );
  if (utilityRanking.length > 0) {
    const attributeRanking = Object.entries(inventory.utilityAttrs).sort(
      mostFirst,
    );
    const uses = sum(utilityRanking.map(([, n]) => n));
    section("U- UTILITY SYSTEM — a vocabulary that maps closely onto Trix", [
      `  ${utilityRanking.length} u-* classes, ${uses} uses. Most used:`,
      ...utilityRanking.slice(0, 8).map(ranked),
      ...(attributeRanking.length > 0
        ? [
            "  Options set through attributes, which Trix usually takes as props:",
            ...attributeRanking.map(ranked),
          ]
        : []),
    ]);
  }

  section(
    "LIBRARIES — behaviour to rebuild by hand",
    Object.entries(inventory.libraries)
      .sort(([, x], [, y]) => y.length - x.length)
      .map(
        ([name, pages]) =>
          `  ${left(name, 12)} on ${right(pages.length, 3)} page(s)`,
      ),
  );

  section(
    "OTHER data-wf-* MARKERS",
    Object.entries(inventory.componentMarkers).map(
      ([name, values]) =>
        `  ${name}: ${Object.keys(values).length} distinct value(s)`,
    ),
  );

  section(
    "EMBEDS — custom code, to go through one at a time",
    inventory.embeds.map(
      (entry) => `  ${left(entry.page, 28)} ${entry.embeds} embed(s)`,
    ),
  );

  section(
    "THIRD-PARTY SCRIPTS — decide which ones stay",
    Object.entries(inventory.externalScripts).map(
      ([source, n]) => `  ${right(n, 3)}×  ${source}`,
    ),
  );

  out.push(
    "",
    "─".repeat(64),
    "Whatever is still unknown, ask the Webflow MCP or the site's owner.",
  );
  return out;
}
