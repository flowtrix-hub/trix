/**
 * The links `Nav` and `Footer` show unless a page hands them others: the home
 * page, and the demo pages while `DEMO_PAGES` is on.
 */
import { DEMO_PAGES } from "@/consts.ts";

export type NavItem = {
  /** The link's text. */
  label: string;
  /** Where it goes: a path such as `/about`, or a full URL. */
  href: string;
};

export function defaultLinks(): NavItem[] {
  return [
    { label: "Home", href: "/" },
    ...(DEMO_PAGES
      ? [
          { label: "Style Guide", href: "/style-guide" },
          { label: "Components", href: "/components" },
        ]
      : []),
  ];
}
