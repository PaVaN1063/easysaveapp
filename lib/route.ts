import "server-only";
import { isSignedIn } from "./auth";
import { LookupError } from "./apify";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Shared wrapper: checks login, reads the query, and turns problems into a clear message. */
export function lookup<T>(parse: (q: string) => string | null, badInput: string, find: (id: string) => Promise<T | null>, missing: string) {
  return async (request: Request) => {
    if (!(await isSignedIn())) return fail("Please sign in again.", 401);
    const body = await request.json().catch(() => null);
    const id = typeof body?.q === "string" && body.q.length < 500 ? parse(body.q) : null;
    if (!id) return fail(badInput, 400);
    try {
      const result = await find(id);
      return result ? Response.json(result) : fail(missing, 404);
    } catch (error) {
      if (error instanceof LookupError) return fail(error.message, error.status);
      console.error(error);
      return fail("Something went wrong. Try again.", 500);
    }
  };
}
