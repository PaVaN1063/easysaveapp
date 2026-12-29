import "server-only";

const BASE = process.env.APIFY_BASE_URL ?? "https://api.apify.com";
/** One lookup can never cost more than this, whatever the tool does. */
const MAX_CHARGE_USD = "0.05";

export class LookupError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}
export type Item = Record<string, unknown>;

function token() {
  const value = process.env.APIFY_TOKEN;
  if (!value) throw new LookupError("Add APIFY_TOKEN in your settings first.", 503);
  return value;
}

export async function runActor(actor: string, input: object): Promise<Item[]> {
  const query = new URLSearchParams({ timeout: "100", maxTotalChargeUsd: MAX_CHARGE_USD });
  let res: Response;
  try {
    res = await fetch(`${BASE}/v2/acts/${actor}/run-sync-get-dataset-items?${query}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(110_000),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof LookupError) throw error;
    throw new LookupError("The lookup took too long. Try again.", 504);
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const type = (body as { error?: { type?: string } } | null)?.error?.type ?? "unknown";
    console.error("Apify error", actor, res.status, type);
    if (res.status === 401) throw new LookupError("Apify didn't accept the token. Check APIFY_TOKEN.", 502);
    if (res.status === 402 || /usage|limit-exceeded|not-enough/.test(type))
      throw new LookupError("This month's free Apify credit is used up. It renews next month.", 402);
    if (res.status === 408) throw new LookupError("The lookup took too long. Try again.", 504);
    throw new LookupError("The lookup service had a problem. Try again in a minute.", 502);
  }
  return Array.isArray(body) ? (body as Item[]) : [];
}

export async function usage(): Promise<{ used: number; limit: number } | null> {
  const res = await fetch(`${BASE}/v2/users/me/limits`, {
    headers: { Authorization: `Bearer ${token()}` },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const { data } = await res.json();
  const used = data?.current?.monthlyUsageUsd, limit = data?.limits?.maxMonthlyUsageUsd;
  return typeof used === "number" && typeof limit === "number" ? { used, limit } : null;
}
