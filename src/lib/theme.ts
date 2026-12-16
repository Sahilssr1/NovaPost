/**
 * Light / dark / system theme, saved per device.
 *
 * The choice is kept in a cookie (shared by kalavix.in and admin.kalavix.in when COOKIE_DOMAIN is
 * set; `<html data-cookie-domain>` passes it to the browser) and in localStorage as a fallback.
 * The inline script (THEME_SCRIPT) runs in <head> before the page paints, so there is no white
 * flash for dark-mode users. `<html>` gets the `dark` class and `data-theme` (the saved choice).
 */
export type ThemeChoice = "light" | "dark" | "system";
export const THEME_KEY = "kx-theme";
/** Used when nothing is saved yet. */
export const DEFAULT_THEME: ThemeChoice = "system";

// Plain ES5 so it can run inline before anything else. Keep in step with readTheme/writeThemeCookie.
export const THEME_SCRIPT = `(function(){try{var K="${THEME_KEY}",e=document.documentElement,ok=function(v){return v==="light"||v==="dark"||v==="system"};var m=document.cookie.match(/(?:^|; )${THEME_KEY}=(\\w+)/),c=m&&ok(m[1])?m[1]:null,l=null;try{l=localStorage.getItem(K)}catch(_){}var t=c||(ok(l)?l:"${DEFAULT_THEME}");if(!c&&ok(l)){var dm=e.getAttribute("data-cookie-domain");document.cookie=K+"="+l+"; Path=/; Max-Age=31536000; SameSite=Lax"+(dm?"; Domain="+dm:"")+(location.protocol==="https:"?"; Secure":"")}var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);e.classList.toggle("dark",d);e.dataset.theme=t;e.style.colorScheme=d?"dark":"light";}catch(_){}})();`;

const valid = (v: unknown): v is ThemeChoice => v === "light" || v === "dark" || v === "system";

export function readTheme(): ThemeChoice {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const m = document.cookie.match(new RegExp(`(?:^|; )${THEME_KEY}=(\\w+)`));
  if (m && valid(m[1])) return m[1];
  try {
    const t = window.localStorage.getItem(THEME_KEY);
    if (valid(t)) return t;
  } catch {
    /* storage blocked */
  }
  return DEFAULT_THEME;
}

function writeThemeCookie(choice: ThemeChoice) {
  const domain = document.documentElement.dataset.cookieDomain;
  document.cookie = `${THEME_KEY}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax${domain ? `; Domain=${domain}` : ""}${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  if (el.dataset.theme === choice && el.classList.contains("dark") === dark) return;
  // no colour transitions while switching (avoids a slow fade on every element)
  el.classList.add("theme-switching");
  el.classList.toggle("dark", dark);
  el.dataset.theme = choice;
  el.style.colorScheme = dark ? "dark" : "light";
  window.setTimeout(() => el.classList.remove("theme-switching"), 50);
}

export function saveTheme(choice: ThemeChoice) {
  writeThemeCookie(choice);
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private mode: the cookie still works */
  }
  applyTheme(choice);
  window.dispatchEvent(new CustomEvent("kx-theme", { detail: choice }));
}
