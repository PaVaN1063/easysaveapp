import type { Metadata } from "next";
import Link from "next/link";
import Policy from "@/components/Policy";
import { AUTHOR, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Privacy | ${SITE_NAME}` };

export default function Privacy() {
  return (
    <Policy title="Privacy policy">
      <p>{SITE_NAME} is a private, personal website. Only its owner can sign in.</p>
      <h2>What the site keeps</h2>
      <p>The site has no database. It does not store your searches, results or downloads, and it has no ads or visitor tracking.</p>
      <h2>What happens when you search</h2>
      <p>The link or username you enter goes to Apify, a data service, which looks up public information on Instagram or LinkedIn. Apify may keep a record of the lookup under its own privacy policy. Pictures and videos pass through this site to your device and are not saved here.</p>
      <h2>What happens to your clips and photos</h2>
      <p>Merging clips and resizing photos happen on your own device. They are never uploaded.</p>
      <h2>Hosting</h2>
      <p>The site runs on Vercel, which may log technical details such as IP address, time and page for security.</p>
      <h2>Other people&apos;s information</h2>
      <p>The site shows only information that is already public. If something here concerns you, or you want to ask about it, contact <a href={AUTHOR.url}>{AUTHOR.name}</a>.</p>
      <h2>Cookies</h2>
      <p>See the <Link href="/cookies">cookie policy</Link>.</p>
    </Policy>
  );
}
