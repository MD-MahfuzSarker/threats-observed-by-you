import "server-only";
import { getDb, type Database } from "./db.ts";
import { orgFromApiKey, rateLimit } from "./service.ts";
import { currentUser } from "./session.ts";
import { UserError } from "./types.ts";

export function apiError(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Lets in signed-in users and "Authorization: Bearer <API key>", at most 60 requests a minute. */
export async function withAccess(request: Request, work: (db: Database) => Promise<Response>): Promise<Response> {
  try {
    const db = await getDb();
    const key = /^Bearer (\S{10,100})$/.exec(request.headers.get("authorization") ?? "")?.[1];
    const org = key ? await orgFromApiKey(db, key) : null;
    const user = key ? null : await currentUser();
    if (org === null && !user) return apiError(401, "Send a valid API key: Authorization: Bearer <key>");
    try {
      await rateLimit(db, org !== null ? `api:org:${org}` : `api:user:${user!.id}`, 60, 60);
    } catch (error) {
      if (error instanceof UserError) return apiError(429, error.message);
      throw error;
    }
    return await work(db);
  } catch (error) {
    console.error(error);
    return apiError(500, "Something went wrong.");
  }
}
