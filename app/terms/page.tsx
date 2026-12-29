import type { Metadata } from "next";
import Policy from "@/components/Policy";
import { AUTHOR, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Terms | ${SITE_NAME}` };

export default function Terms() {
  return (
    <Policy title="Terms and disclaimer">
      <h2>Personal use</h2>
      <p>{SITE_NAME} is for its owner&apos;s personal use. It is not a public service.</p>
      <h2>Copyright</h2>
      <p>Videos, pictures and profiles belong to the people who made them. Save only what you own or have permission to use, and don&apos;t repost it without permission.</p>
      <h2>Respect for others</h2>
      <p>Don&apos;t use this site to harass, track or impersonate anyone.</p>
      <h2>Not connected to the platforms</h2>
      <p>{SITE_NAME} is not affiliated with or endorsed by Instagram, Meta, LinkedIn, Microsoft, YouTube, Google or Apify. Their names and trademarks belong to them.</p>
      <h2>No guarantee</h2>
      <p>The site is provided as it is. Results can be missing, out of date or wrong, and a tool may stop working at any time.</p>
      <h2>Content concerns</h2>
      <p>If you own something and have a concern, contact <a href={AUTHOR.url}>{AUTHOR.name}</a>.</p>
    </Policy>
  );
}
