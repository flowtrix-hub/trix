// The hosts YouTube serves its pages, thumbnails and video from.
const HOSTS = ["youtube.com", "youtu.be", "ytimg.com", "googlevideo.com"];

/**
 * The host of `url` when YouTube serves it (one of the hosts above or any
 * subdomain of one), so that a poster loading from it reaches YouTube before
 * play is pressed. Undefined for any other address, a relative one included.
 */
export function youtubeHost(url: string): string | undefined {
  let host: string;
  try {
    host = new URL(url, "https://localhost").hostname.replace(/\.$/, "");
  } catch {
    return undefined;
  }
  return HOSTS.some((name) => host === name || host.endsWith(`.${name}`))
    ? host
    : undefined;
}
