import type { Metadata } from "next";
import { Hind_Siliguri } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { THEME_COOKIE, toTheme } from "@/lib/themes";
import "./globals.css";

const font = Hind_Siliguri({ subsets: ["latin", "bengali"], weight: ["400", "500", "600", "700"], variable: "--font" });

export const metadata: Metadata = {
  title: { default: "TOY: Threats Observed by You", template: "%s · TOY" },
  description: "TOY (Threats Observed by You) lets organizations in Bangladesh share cyber threats anonymously and get ready-made firewall rules.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" data-theme={theme} className={font.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
