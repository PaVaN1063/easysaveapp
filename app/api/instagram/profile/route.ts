import { runActor } from "@/lib/apify";
import { instagramUsername } from "@/lib/links";
import { lookup } from "@/lib/route";
import { toInstagramProfile } from "@/lib/shape";

export const maxDuration = 120;
export const POST = lookup(
  instagramUsername,
  "Enter an Instagram username or profile link.",
  async (name) => toInstagramProfile((await runActor("apify~instagram-profile-scraper", { usernames: [name] }))[0]),
  "Profile not found. Check the username.",
);
