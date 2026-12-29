import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import Splash from "@/components/Splash";
import { SITE_NAME } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = { title: SITE_NAME, robots: { index: false, follow: false }, appleWebApp: { capable: true, title: SITE_NAME } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F4F5F8" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    // The splash script marks <html> before React starts, so that one difference is expected.
    <html lang="en" className={GeistSans.className} suppressHydrationWarning>
      <body><Splash />{children}</body>
    </html>
  );
}
