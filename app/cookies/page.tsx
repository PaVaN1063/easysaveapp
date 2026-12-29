import type { Metadata } from "next";
import Policy from "@/components/Policy";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Cookies | ${SITE_NAME}` };

export default function Cookies() {
  return (
    <Policy title="Cookie policy">
      <p>{SITE_NAME} uses one cookie, and only after you sign in.</p>
      <dl className="facts">
        <div><dt>Name</dt><dd>session</dd></div>
        <div><dt>What it does</dt><dd>Keeps you signed in</dd></div>
        <div><dt>How long it lasts</dt><dd>30 days, or until you sign out</dd></div>
      </dl>
      <p>The site can&apos;t work without it. There are no advertising or analytics cookies, so there is no cookie banner. You can delete the cookie in your browser settings, and you will be signed out.</p>
    </Policy>
  );
}
