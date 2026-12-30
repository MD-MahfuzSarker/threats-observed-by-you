import { ShieldHalf } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { THEME_COOKIE, toTheme } from "@/lib/themes";
import { ThemePicker } from "./theme-picker";

export async function SiteHeader({ children, home = "/" }: { children?: ReactNode; home?: string }) {
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <header className="site-header">
      <Link href={home} className="brand"><ShieldHalf size={22} aria-hidden /> TOY</Link>
      {children}
      <ThemePicker initial={theme} />
    </header>
  );
}
