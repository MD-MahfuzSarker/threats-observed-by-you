"use client";

import { Palette } from "lucide-react";
import { THEME_COOKIE, THEMES, type Theme } from "@/lib/themes";

export function ThemePicker({ initial }: { initial: Theme }) {
  function change(theme: string) {
    document.documentElement.dataset.theme = theme;
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <label className="theme-picker">
      <Palette size={16} aria-hidden />
      <span className="sr-only">Theme</span>
      <select defaultValue={initial} onChange={(e) => change(e.target.value)}>
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>{t.label}</option>
        ))}
      </select>
    </label>
  );
}
