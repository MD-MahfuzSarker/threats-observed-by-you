import { apiError, withAccess } from "@/lib/api";
import { FORMAT_INFO, generateRules, RULE_FORMATS } from "@/lib/rules";
import { activeRuleItems } from "@/lib/service";

/** The blocklist as a file, for example ?format=nginx */
export function GET(request: Request) {
  return withAccess(request, async (db) => {
    const wanted = new URL(request.url).searchParams.get("format") ?? "nginx";
    const format = RULE_FORMATS.find((f) => f === wanted);
    if (!format) return apiError(400, `Unknown format. Use one of: ${RULE_FORMATS.join(", ")}`);
    return new Response(generateRules(format, await activeRuleItems(db), new Date()), {
      headers: {
        "Content-Type": format === "json" ? "application/json" : "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${FORMAT_INFO[format].file}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
