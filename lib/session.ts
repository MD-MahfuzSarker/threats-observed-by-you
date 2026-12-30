import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "./db.ts";
import { userFromSession } from "./service.ts";
import type { Role, User } from "./types.ts";

export const SESSION_COOKIE = "toy_session";

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? userFromSession(await getDb(), token) : null;
});

/** For pages: sends visitors to the login page and wrong roles to the dashboard. */
export async function requireUser(...roles: Role[]): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect("/dashboard");
  return user;
}
