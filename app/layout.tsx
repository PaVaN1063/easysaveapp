import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { SITE_NAME } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = { title: SITE_NAME, robots: { index: false, follow: false }, appleWebApp: { capable: true, title: SITE_NAME } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F4F5F8" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={GeistSans.className}><body>{children}</body></html>;
}
