/**
 * How `Counter` writes its number at build.
 */

/**
 * The decimals `value` is written with, as `String` prints it, exponent form
 * included (`1.5e-7` has 8, `1.5e21` none), up to Intl's limit of 20.
 */
export function decimalsOf(value: number): number {
  const [digits, exponent = "0"] = String(value).split("e");
  const written = digits.split(".")[1]?.length ?? 0;
  return Math.min(Math.max(written - Number(exponent), 0), 20);
}

/**
 * `Intl.NumberFormat` for a Counter. A locale or options Intl refuses still
 * stop the build, with an error that names them.
 */
export function numberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch (error) {
    throw new Error(
      `<Counter> can't write a number for locale ${JSON.stringify(locale)} with format ${JSON.stringify(options)}: ${(error as Error).message}`,
      { cause: error },
    );
  }
}
