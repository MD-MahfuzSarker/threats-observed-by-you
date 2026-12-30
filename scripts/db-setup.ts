/** Creates the tables and demo data in Postgres. Vercel runs this before every build. */
import { databaseUrl, openPostgres, prepare } from "../lib/db.ts";

const url = databaseUrl();
if (!url) {
  console.warn("DATABASE_URL is not set, so database setup was skipped. Connect a Postgres database and redeploy.");
} else {
  const db = await openPostgres(url);
  try {
    await prepare(db);
    console.log("Database is ready.");
  } finally {
    await db.close();
  }
}
