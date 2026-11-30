// One counter for the whole process, never reset: numbers keep climbing across
// the pages of a build and the requests of the dev server. Unique within a
// page is all a caller relies on.
let issued = 0;

/**
 * An id or group name no other call on the page will produce, such as
 * `accordion-3`. Accordion names its `<details>` group with it.
 */
export function uid(prefix: string): string {
  issued++;
  return `${prefix}-${issued}`;
}
