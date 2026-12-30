import { databaseUrl, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await (await getDb()).query("SELECT 1 FROM users LIMIT 1");
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error(error);
    const hint = process.env.VERCEL && !databaseUrl() ? "DATABASE_URL is missing" : "Database is not reachable or not set up";
    return Response.json({ status: "error", hint }, { status: 503 });
  }
}
