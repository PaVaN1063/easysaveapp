import type { Item } from "./apify";
import { isMediaUrl } from "./links";

export type Media = { id: string; image: string | null; video: string | null };
/** A post, or a highlight: one or more pictures and videos that belong together. */
export type Album = { id: string; title: string; cover: string | null; items: Media[] };
export type InstagramStories = { stories: Media[]; highlights: Album[] };
export type Reel = { creator: string; caption: string; video: string; cover: string | null };
export type InstagramProfile = {
  username: string; name: string; picture: string; isPrivate: boolean;
  posts: number | null; followers: number | null; following: number | null;
  bio: string; recent: Album[];
};
export type Entry = { title: string; place: string; when: string };
export type LinkedInProfile = {
  handle: string; name: string; headline: string; location: string; about: string; followers: number | null;
  picture: string | null; banner: string | null; experience: Entry[]; education: Entry[]; skills: string[];
};

const obj = (v: unknown): Item => (v && typeof v === "object" && !Array.isArray(v) ? (v as Item) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (...vs: unknown[]) => (vs.find((v) => typeof v === "number") as number | undefined) ?? null;

/** Text from a string, a number, or an object such as { name } / { text } / { year }. */
function text(...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number") return String(v);
    const o = obj(v);
    const inner = o.name ?? o.text ?? o.linkedinText ?? o.full ?? o.year;
    if (typeof inner === "string" && inner.trim()) return inner.trim();
    if (typeof inner === "number") return String(inner);
  }
  return "";
}
const media = (...values: unknown[]): string | null => {
  for (const v of values) {
    const url = typeof v === "string" ? v : obj(v).url;
    if (typeof url === "string" && isMediaUrl(url)) return url;
  }
  return null;
};

/** Keeps an item only if it has something we can show. */
function toMedia(value: unknown, index: number): Media[] {
  const o = obj(value);
  const image = media(o.imageUrl, o.displayUrl), video = media(o.videoUrl);
  return image || video ? [{ id: text(o.id, o.shortCode) || String(index), image, video }] : [];
}
function toAlbum(value: unknown, index: number): Album[] {
  const o = obj(value);
  // A carousel post lists its pictures in childPosts. A highlight lists them in items.
  const inside = [o.childPosts, o.items].map(list).find((l) => l.length) ?? [o];
  const items = inside.flatMap(toMedia);
  const id = text(o.shortCode, o.highlightId, o.id) || String(index);
  return items.length ? [{ id, title: text(o.title, o.caption), cover: media(o.coverImageUrl, o.displayUrl) ?? items[0].image, items }] : [];
}

/** Returns null when the account is private or missing. An empty list means there is nothing to show. */
export function toInstagramStories(item: Item | undefined): InstagramStories | null {
  if (!item || /private|not_found|failed/.test(text(item.status))) return null;
  return { stories: list(item.stories).flatMap(toMedia), highlights: list(item.highlights).flatMap(toAlbum) };
}

export function toReel(item: Item | undefined): Reel | null {
  const video = media(item?.videoUrl);
  if (!item || !video) return null;
  return { creator: text(item.ownerUsername), caption: text(item.caption), video, cover: media(item.displayUrl) };
}

export function toInstagramProfile(item: Item | undefined): InstagramProfile | null {
  const picture = media(item?.profilePicUrlHD, item?.profilePicUrl);
  const username = text(item?.username);
  if (!item || !picture || !username) return null;
  return {
    username, name: text(item.fullName), picture, isPrivate: item.private === true,
    posts: num(item.postsCount), followers: num(item.followersCount), following: num(item.followsCount),
    bio: text(item.biography), recent: list(item.latestPosts).flatMap(toAlbum),
  };
}

// LinkedIn tools name the picture differently, so look for any matching key with a LinkedIn image link.
function image(item: Item, want: RegExp, skip: RegExp): string | null {
  const keys = Object.keys(item).filter((k) => want.test(k) && !skip.test(k));
  return media(...keys.map((k) => item[k]));
}
function entry(value: unknown): Entry {
  const o = obj(value);
  const start = text(o.startDate, o.startYear, o.start), end = text(o.endDate, o.endYear, o.end) || (o.current === true ? "Present" : "");
  return {
    title: text(o.title, o.position, o.degree, o.fieldOfStudy, o.degreeName),
    place: text(o.company, o.companyName, o.school, o.schoolName, o.institution),
    when: [start, end].filter(Boolean).join(" to ") || text(o.dates, o.duration),
  };
}
const entries = (v: unknown) => list(v).map(entry).filter((e) => e.title || e.place);

export function toLinkedInProfile(item: Item | undefined, handle: string): LinkedInProfile | null {
  if (!item || /not.?found|error|failed/i.test(text(item.status))) return null;
  const name = text(item.fullName) || [text(item.firstName), text(item.lastName)].filter(Boolean).join(" ");
  if (!name) return null;
  const banner = /banner|cover|background/i;
  return {
    handle, name, headline: text(item.headline, item.currentTitle), location: text(item.location, item.city),
    about: text(item.about, item.summary), followers: num(item.followers, item.followersCount, item.followerCount),
    picture: image(item, /pic|photo|avatar|image/i, banner), banner: image(item, banner, /$^/),
    experience: entries(item.experience ?? item.experiences ?? item.workHistory),
    education: entries(item.education ?? item.educations),
    skills: list(item.skills).map((s) => text(s)).filter(Boolean),
  };
}
