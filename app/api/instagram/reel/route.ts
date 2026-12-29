import { runActor } from "@/lib/apify";
import { reelUrl } from "@/lib/links";
import { lookup } from "@/lib/route";
import { toReel } from "@/lib/shape";

export const maxDuration = 120;
export const POST = lookup(
  reelUrl,
  "Paste a reel link, like instagram.com/reel/…",
  async (url) => toReel((await runActor("apify~instagram-scraper", { directUrls: [url], resultsType: "posts", resultsLimit: 1 }))[0]),
  "No video found. The reel may be private, deleted, or a photo post.",
);
