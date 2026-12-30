import { LogIn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signInAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { SiteHeader } from "@/components/site-header";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { currentUser } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <>
      <SiteHeader><nav aria-label="Main"><Link href="/docs">Docs</Link></nav></SiteHeader>
      <main>
        <h1>Sign in</h1>
        <div className="two">
          <section className="card">
            <h2>Demo accounts for judges</h2>
            <p className="muted">One click signs you in. No registration is needed.</p>
            <div className="demo-logins">
              {DEMO_ACCOUNTS.map((a) => (
                <ActionForm key={a.role} action={signInAction}>
                  <input type="hidden" name="email" value={a.email} />
                  <input type="hidden" name="password" value={a.password} />
                  <button className="button">
                    <span>{ROLE_LABEL[a.role]}<small>{a.can}</small></span>
                    <LogIn size={18} aria-hidden />
                  </button>
                </ActionForm>
              ))}
            </div>
          </section>
          <section className="card">
            <h2>Email and password</h2>
            <ActionForm action={signInAction}>
              <label className="field">Email<input name="email" type="email" autoComplete="username" required /></label>
              <label className="field">Password<input name="password" type="password" autoComplete="current-password" required /></label>
              <button className="button primary">Sign in</button>
            </ActionForm>
            <p className="muted" style={{ marginTop: "1rem" }}>The demo passwords are listed in the <Link href="/docs#logins">docs</Link>.</p>
          </section>
        </div>
      </main>
    </>
  );
}
