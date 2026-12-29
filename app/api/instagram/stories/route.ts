import { runActor } from "@/lib/apify";
import { instagramUsername } from "@/lib/links";
import { lookup } from "@/lib/route";
import { toInstagramStories } from "@/lib/shape";

export const maxDuration = 120;
/** Stories and highlights come from the same lookup, so opening both tabs costs one lookup. */
export const POST = lookup(
  instagramUsername,
  "Enter an Instagram username or profile link.",
  async (name) => toInstagramStories((await runActor("goat255~instagram-stories-highlights-scraper", {
    usernames: [name], includeStories: true, includeHighlights: true, expandHighlightItems: true, maxHighlightsPerUser: 20,
    proxyConfiguration: { useApifyProxy: true, apifyProxyGroups: ["RESIDENTIAL"] },
  }))[0]),
  "Stories and highlights aren't available for this account right now.",
);
