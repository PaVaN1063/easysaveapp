import { isSignedIn } from "@/lib/auth";
import { isMediaUrl } from "@/lib/links";

export const maxDuration = 300;

/** Streams a picture or video from Instagram/LinkedIn. Browsers can't show or save those links directly. */
export async function GET(request: Request) {
  if (!(await isSignedIn())) return new Response("Please sign in again.", { status: 401 });
  const params = new URL(request.url).searchParams;
  const url = params.get("u") ?? "";
  if (!isMediaUrl(url)) return new Response("This link isn't allowed.", { status: 400 });

  const range = request.headers.get("range");
  const res = await fetch(url, {
    headers: range ? { Range: range } : {}, redirect: "error", cache: "no-store", signal: request.signal,
  }).catch(() => null);
  if (!res?.ok || !res.body) return new Response("This link has expired. Press Find again.", { status: 502 });
  const type = res.headers.get("content-type") ?? "";
  if (!/^(image\/(jpeg|png|webp|gif|avif|heic)|video\/mp4)\b/.test(type)) return new Response("Unexpected file type.", { status: 502 });

  const headers = new Headers({ "Content-Type": type, "Cache-Control": "private, max-age=600" });
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  const name = (params.get("name") ?? "").replace(/[^\w.-]/g, "_").slice(0, 80);
  if (name) {
    const ext = type.startsWith("video") ? "mp4" : type.split(/[/;]/)[1].replace("jpeg", "jpg");
    headers.set("Content-Disposition", `attachment; filename="${name}.${ext}"`);
  }
  return new Response(res.body, { status: res.status, headers });
}
