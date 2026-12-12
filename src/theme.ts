// Light / dark / follow-the-system theme, remembered between runs.
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "./env";

export type ThemeMode = "system" | "light" | "dark";
const KEY = "jmd.theme";
const MODES: ThemeMode[] = ["system", "light", "dark"];
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

let mode: ThemeMode = (localStorage.getItem(KEY) as ThemeMode) ?? "system";
if (!MODES.includes(mode)) mode = "system";
const listeners: Array<(mode: ThemeMode, dark: boolean) => void> = [];

export const isDark = () => mode === "dark" || (mode === "system" && systemDark.matches);

function apply() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  // Also theme the native window frame (title bar), where the platform allows it.
  if (isTauri) getCurrentWindow().setTheme(mode === "system" ? null : mode).catch(() => {});
  for (const fn of listeners) fn(mode, dark);
}

export function onThemeChange(fn: (mode: ThemeMode, dark: boolean) => void) {
  listeners.push(fn);
  fn(mode, isDark());
}

export function setTheme(next: ThemeMode) {
  mode = next;
  localStorage.setItem(KEY, mode);
  apply();
}

/** System → Light → Dark → System … */
export function cycleTheme() {
  setTheme(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
}

systemDark.addEventListener("change", () => mode === "system" && apply());
apply();
