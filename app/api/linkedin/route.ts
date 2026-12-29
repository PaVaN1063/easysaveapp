import { runActor } from "@/lib/apify";
import { linkedinHandle } from "@/lib/links";
import { lookup } from "@/lib/route";
import { toLinkedInProfile } from "@/lib/shape";

export const maxDuration = 120;
export const POST = lookup(
  linkedinHandle,
  "Enter a LinkedIn username or a linkedin.com/in/… link.",
  async (handle) =>
    toLinkedInProfile((await runActor("cornersight~linkedin-profile-details", { profiles: [`https://www.linkedin.com/in/${encodeURIComponent(handle)}/`] }))[0], handle),
  "Profile not found, or it's hidden from people who aren't signed in to LinkedIn.",
);
