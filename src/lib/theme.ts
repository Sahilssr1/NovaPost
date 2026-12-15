/**
 * Light / dark / system theme. Saved per device in localStorage.
 *
 * The inline script (THEME_SCRIPT) runs in <head> before the page paints, so
 * there is no white flash for dark-mode users. `<html>` gets the `dark` class
 * and `data-theme` (the saved choice).
 */
export type ThemeChoice = "light" | "dark" | "system";
export const THEME_KEY = "kx-theme";
/** Used when nothing is saved yet. */
export const DEFAULT_THEME: ThemeChoice = "system";

export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"&&t!=="system")t="${DEFAULT_THEME}";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.dataset.theme=t;e.style.colorScheme=d?"dark":"light";}catch(_){}})();`;

export function readTheme(): ThemeChoice {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const t = window.localStorage.getItem(THEME_KEY);
  return t === "light" || t === "dark" || t === "system" ? t : DEFAULT_THEME;
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  // no colour transitions while switching (avoids a slow fade on every element)
  el.classList.add("theme-switching");
  el.classList.toggle("dark", dark);
  el.dataset.theme = choice;
  el.style.colorScheme = dark ? "dark" : "light";
  window.setTimeout(() => el.classList.remove("theme-switching"), 50);
}

export function saveTheme(choice: ThemeChoice) {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private mode: still apply for this visit */
  }
  applyTheme(choice);
  window.dispatchEvent(new CustomEvent("kx-theme", { detail: choice }));
}
