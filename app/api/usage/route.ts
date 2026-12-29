import { isSignedIn } from "@/lib/auth";
import { usage } from "@/lib/apify";

export async function GET() {
  if (!(await isSignedIn())) return Response.json(null, { status: 401 });
  return Response.json(await usage().catch(() => null));
}
