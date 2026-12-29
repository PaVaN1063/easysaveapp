import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/site";

/** Lets a phone open the home-screen icon as an app, without the browser's address and progress bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME, short_name: SITE_NAME, start_url: "/", scope: "/", display: "standalone",
    background_color: "#11141C", theme_color: "#F4F5F8",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
