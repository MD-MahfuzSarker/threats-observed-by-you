export const THEMES = [
  { id: "night", label: "Night" },
  { id: "day", label: "Day" },
  { id: "sundarban", label: "Sundarban" },
  { id: "contrast", label: "High contrast" },
] as const;
export type Theme = (typeof THEMES)[number]["id"];

export const THEME_COOKIE = "toy_theme";

export function toTheme(value: string | undefined): Theme {
  return THEMES.find((t) => t.id === value)?.id ?? "night";
}
