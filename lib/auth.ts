import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "session";
export const MAX_AGE = 60 * 60 * 24 * 30;

function config() {
  const password = process.env.SITE_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  return password.length >= 8 && secret.length >= 32 ? { password, secret } : null;
}
export const isConfigured = () => config() !== null;

const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

// The password is part of the signature, so changing it signs every device out.
const sign = (expires: string, c: { password: string; secret: string }) =>
  createHmac("sha256", c.secret).update(`${expires}.${c.password}`).digest("hex");

export function checkPassword(value: unknown): boolean {
  const c = config();
  return !!c && typeof value === "string" && same(value, c.password);
}
export function newSession(): string {
  const c = config();
  if (!c) throw new Error("Login is not configured");
  const expires = String(Date.now() + MAX_AGE * 1000);
  return `${expires}.${sign(expires, c)}`;
}
export async function isSignedIn(): Promise<boolean> {
  const c = config();
  const value = (await cookies()).get(COOKIE)?.value;
  if (!c || !value) return false;
  const [expires, signature] = value.split(".");
  return !!signature && Number(expires) > Date.now() && same(signature, sign(expires, c));
}
