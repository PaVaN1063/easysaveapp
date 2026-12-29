/** Turns whatever was pasted into a clean id. Returns null if it isn't usable. */
function toUrl(input: string): URL | null {
  const text = input.trim();
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}
const isHost = (url: URL, host: string) => url.hostname === host || url.hostname.endsWith(`.${host}`);

export function reelUrl(input: string): string | null {
  const url = toUrl(input);
  if (!url || !isHost(url, "instagram.com")) return null;
  const match = url.pathname.match(/^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,40})\/?/);
  return match ? `https://www.instagram.com/${match[1] === "p" ? "p" : "reel"}/${match[2]}/` : null;
}

const RESERVED = new Set(["p", "reel", "reels", "tv", "stories", "explore", "accounts", "direct"]);
export function instagramUsername(input: string): string | null {
  const text = input.trim();
  let name = text.replace(/^@/, "");
  if (text.includes("/")) {
    const url = toUrl(text);
    if (!url || !isHost(url, "instagram.com")) return null;
    name = url.pathname.split("/")[1] ?? "";
    if (RESERVED.has(name.toLowerCase())) return null;
  }
  return /^(?!.*\.\.)[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/i.test(name) ? name.toLowerCase() : null;
}

export function linkedinHandle(input: string): string | null {
  const text = input.trim();
  let name = text.replace(/^@/, "").replace(/^in\//i, "");
  if (name.includes("/")) {
    const url = toUrl(text);
    if (!url || !isHost(url, "linkedin.com")) return null;
    const match = url.pathname.match(/^\/in\/([^/]+)/);
    if (!match) return null;
    name = match[1];
  }
  try {
    name = decodeURIComponent(name);
  } catch {
    return null;
  }
  return /^[\p{L}\p{N}_-]{3,100}$/u.test(name) ? name : null;
}

const MEDIA_HOSTS = ["cdninstagram.com", "fbcdn.net", "licdn.com"];
// The LinkedIn lookup keeps its copy of the profile picture here. Only this exact server is allowed.
const LINKEDIN_PICTURE_HOST = "s3.b2b-enrichment.com";
/** The download route may only fetch from these media servers. */
export function isMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && (url.hostname === LINKEDIN_PICTURE_HOST || MEDIA_HOSTS.some((h) => isHost(url, h)));
  } catch {
    return false;
  }
}
