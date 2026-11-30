// Anything that is not a letter, a combining mark or a digit, in any script.
const separators = /[^\p{L}\p{M}\p{N}]+/gu;

/**
 * Turns a label into the name of a form field or the key of a tab: trimmed,
 * lower-cased, and each run of anything other than letters, marks and digits
 * replaced by a single hyphen, with none left at either end. Japanese,
 * Cyrillic or accented labels keep their letters (`料金` stays `料金`, so a
 * `?tab=料金` link works). Choice, Input, Range, Select, Tabs and Textarea
 * rely on it. A label of punctuation alone gives `""`, which callers treat
 * as "no slug" and replace with something of their own.
 *
 * The Tabs script ships this file to the browser, so it imports nothing.
 */
export function slug(text: string): string {
  const hyphenated = text.trim().toLowerCase().replace(separators, "-");
  // Runs collapse first, so at most one hyphen can sit at each end.
  return hyphenated.replace(/^-|-$/g, "");
}
