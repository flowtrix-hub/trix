import type { APIRoute } from "astro";

const plainText = "text/plain; charset=utf-8";

/**
 * The file's text. Trix disallows nothing: a page that should stay out of
 * search says so in its own robots tag and is left out of the sitemap, so
 * crawlers may still fetch it. A migrated site carries its source's rules
 * here as they were. The sitemap is named only when the build knows
 * the site's address, as an absolute URL beneath it. The SEO audit reads that
 * line, so it keeps the form `Sitemap: <url>`.
 */
function robotsTxt(site?: URL): string {
  let text = "User-agent: *\nAllow: /\n";
  if (site) {
    const sitemap = new URL("sitemap-index.xml", site);
    text += `\nSitemap: ${sitemap.href}\n`;
  }
  return text;
}

/**
 * Built once, to `/robots.txt`. A staging copy that must stay out of search
 * is the place for a `Disallow: /`.
 */
export const GET: APIRoute = (context) =>
  new Response(robotsTxt(context.site), {
    headers: { "Content-Type": plainText },
  });
