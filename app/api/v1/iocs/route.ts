import { withAccess } from "@/lib/api";
import { activeRuleItems } from "@/lib/service";

/** Every verified indicator that has not expired. */
export function GET(request: Request) {
  return withAccess(request, async (db) => {
    const indicators = await activeRuleItems(db);
    return Response.json(
      { generated_at: new Date().toISOString(), count: indicators.length, indicators },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
