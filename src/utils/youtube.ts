// The hosts a YouTube video's address is on.
const HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
];
const ID = /^[\w-]{11}$/;

/**
 * The 11-character id in a YouTube video's id or address, or nothing: no
 * iframe is ever built from loose text.
 */
export function youtubeId(value: string): string | undefined {
  let candidate: string | null | undefined = value.trim();
  if (!ID.test(candidate)) {
    let url: URL;
    try {
      url = new URL(
        /^[a-z][a-z\d+.-]*:/i.test(candidate)
          ? candidate
          : `https://${candidate}`,
      );
    } catch {
      return undefined;
    }
    const [, first, second] = url.pathname.split("/");
    if (url.hostname === "youtu.be") candidate = first;
    else if (!HOSTS.includes(url.hostname)) candidate = undefined;
    else if (url.pathname === "/watch") candidate = url.searchParams.get("v");
    else if (["embed", "shorts", "live"].includes(first)) candidate = second;
    else candidate = undefined;
  }
  // A playlist's and a channel's live embed are 11 characters too.
  return candidate &&
    ID.test(candidate) &&
    candidate !== "videoseries" &&
    candidate !== "live_stream"
    ? candidate
    : undefined;
}

/**
 * The host of `url` when YouTube serves it: one of the hosts above, ytimg.com
 * or googlevideo.com, where it serves thumbnails and video, or a subdomain of
 * one. A poster loading from it reaches YouTube before play is pressed.
 * Undefined for any other address, a relative one included.
 */
export function youtubeHost(url: string): string | undefined {
  let host: string;
  try {
    host = new URL(url, "https://localhost").hostname.replace(/\.$/, "");
  } catch {
    return undefined;
  }
  return [...HOSTS, "ytimg.com", "googlevideo.com"].some(
    (name) => host === name || host.endsWith(`.${name}`),
  )
    ? host
    : undefined;
}
