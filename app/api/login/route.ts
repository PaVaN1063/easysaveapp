import { cookies } from "next/headers";
import { checkPassword, COOKIE, isConfigured, MAX_AGE, newSession } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isConfigured())
    return Response.json({ error: "Set SITE_PASSWORD (8+ characters) and SESSION_SECRET (32+ characters) first." }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!checkPassword(body?.password)) {
    await new Promise((done) => setTimeout(done, 1000)); // slows down guessing
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  // "lax" and not "strict": with strict, opening the site from another app or a link shows the login page again.
  (await cookies()).set(COOKIE, newSession(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE,
  });
  return Response.json({ ok: true });
}
