"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import * as service from "@/lib/service";
import { currentUser, SESSION_COOKIE } from "@/lib/session";
import { CATEGORIES, INDICATOR_TYPES, SECTORS, SEVERITIES, UserError, type User } from "@/lib/types";

export interface FormState {
  error?: string;
  ok?: string;
  /** Shown once, for example a new password or API key. */
  secret?: string;
}

/** Turns expected errors into messages and hides the details of unexpected ones. */
async function run(work: () => Promise<FormState>): Promise<FormState> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    if (error instanceof z.ZodError) return { error: error.issues[0]?.message ?? "Please check the form." };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

async function me(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new UserError("Your session has ended. Please sign in again.");
  return user;
}

const fields = (form: FormData) => Object.fromEntries(form);

const loginSchema = z.object({ email: z.string().min(1, "Enter your email.").max(200), password: z.string().min(1, "Enter your password.").max(200) });

export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await run(async () => {
    const { email, password } = loginSchema.parse(fields(form));
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const token = await service.signIn(await getDb(), email, password, ip);
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: service.SESSION_HOURS * 3600,
    });
    return {};
  });
  if (result.error) return result;
  redirect("/dashboard");
}

export async function signOutAction() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await service.signOut(await getDb(), token);
  jar.delete(SESSION_COOKIE);
  redirect("/");
}

const reportSchema = z.object({
  type: z.enum(INDICATOR_TYPES),
  value: z.string().trim().min(1, "Enter the IP address, domain or hash.").max(300),
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  evidence: z.string().trim().min(3, "Describe what happened in a few words.").max(2000),
});

async function share(items: z.infer<typeof reportSchema>[]): Promise<FormState> {
  const { added, duplicates } = await service.submitReports(await getDb(), await me(), items);
  revalidatePath("/", "layout");
  const again = duplicates ? ` ${duplicates} had already been shared by your organization.` : "";
  return { ok: `${added} shared anonymously and sent to a verifier.${again}` };
}

/** Called by the log scanner with the findings the analyst selected. */
export async function shareFindingsAction(items: unknown): Promise<FormState> {
  return run(async () => share(z.array(reportSchema).min(1, "Select at least one finding.").max(50, "Share at most 50 findings at a time.").parse(items)));
}

export async function reportAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => share([reportSchema.parse(fields(form))]));
}

const reviewSchema = z.object({
  id: z.coerce.number().int().positive(),
  decision: z.enum(["verified", "rejected"]),
  days: z.coerce.number().refine((d) => (service.BLOCK_DAYS as readonly number[]).includes(d), "Choose how long to block."),
  note: z.string().max(300),
});

export async function reviewAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const input = reviewSchema.parse(fields(form));
    await service.reviewThreat(await getDb(), await me(), input);
    revalidatePath("/", "layout");
    return { ok: input.decision === "verified" ? "Approved. It is now in every partner's blocklist." : "Rejected. It is not in the blocklist." };
  });
}

export async function apiKeyAction(): Promise<FormState> {
  return run(async () => {
    const secret = await service.createApiKey(await getDb(), await me());
    revalidatePath("/rules");
    return { ok: "Copy this key now. It will not be shown again.", secret };
  });
}

const orgSchema = z.object({
  name: z.string().trim().min(3, "The name needs at least 3 characters.").max(80),
  sector: z.enum(SECTORS),
  email: z.email("Enter a valid email address.").max(200),
  role: z.enum(["analyst", "member"]),
});

export async function createOrgAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const secret = await service.createOrg(await getDb(), await me(), orgSchema.parse(fields(form)));
    revalidatePath("/admin");
    return { ok: "Partner added. Give them this password; it will not be shown again.", secret };
  });
}

export async function orgActiveAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const { id, active } = z.object({ id: z.coerce.number().int(), active: z.enum(["true", "false"]) }).parse(fields(form));
    await service.setOrgActive(await getDb(), await me(), id, active === "true");
    revalidatePath("/admin");
    return {};
  });
}

export async function addAllowlistAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const input = z
      .object({ value: z.string().trim().min(1, "Enter an IP address or domain.").max(300), reason: z.string().trim().min(3, "Write a short reason.").max(200) })
      .parse(fields(form));
    await service.addAllowlist(await getDb(), await me(), input.value, input.reason);
    revalidatePath("/", "layout");
    return { ok: "Added. It can no longer be blocked." };
  });
}

export async function removeAllowlistAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    await service.removeAllowlist(await getDb(), await me(), z.string().max(300).parse(form.get("value")));
    revalidatePath("/admin");
    return {};
  });
}

export async function resetDemoAction(): Promise<FormState> {
  return run(async () => {
    await service.resetDemoData(await getDb(), await me());
    revalidatePath("/", "layout");
    return { ok: "Demo data is back to its starting point." };
  });
}
