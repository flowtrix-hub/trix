/**
 * What `Form` sends as `send="json"`, with no imports: Form's script bundles
 * this file for the browser, and no server-only package belongs there.
 */

/**
 * The entries of a `FormData` as a JSON object. Values stay the strings
 * `FormData` holds. A name seen twice becomes an array, and every name in
 * `arrays` is one even when it is empty or seen once. An empty file is
 * skipped, as the browser sends it as no file; a real one throws, since JSON
 * can't carry it.
 */
export function toJson(
  entries: Iterable<[string, FormDataEntryValue]>,
  arrays: Iterable<string> = [],
): Record<string, string | string[]> {
  const body = new Map<string, string | string[]>();
  for (const name of arrays) body.set(name, []);
  for (const [name, value] of entries) {
    if (typeof value !== "string") {
      if (!value.size) continue;
      throw new TypeError(`"${name}" is a file, and JSON can't carry a file.`);
    }
    const had = body.get(name);
    body.set(
      name,
      had === undefined
        ? value
        : [...(Array.isArray(had) ? had : [had]), value],
    );
  }
  // A Map, so a field named `__proto__` is a key of its own.
  return Object.fromEntries(body);
}

/**
 * Why a form with this `send` can't be built, or `undefined` when it can. A
 * demo form sends nothing, so nothing is wrong with it.
 */
export function sendProblem(form: {
  tag: string;
  send: string;
  method: string;
  demo: boolean;
  hasFile: boolean;
}): string | undefined {
  if (form.send !== "json" || form.demo) return;
  const start = `[trix] ${form.tag} has send="json"`;
  if (form.hasFile)
    return `${start} and a file input, and JSON can't carry a file. Remove \`send="json"\` to post FormData, or remove the file input.`;
  if (form.method === "get")
    return `${start} and method="get", and a GET form loads its address instead of sending a body. Remove one of the two.`;
}
