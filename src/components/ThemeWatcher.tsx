"use client";
import { useEffect } from "react";
import { THEME_KEY, applyTheme, readTheme } from "@/lib/theme";

/**
 * Follows the OS setting while "System" is chosen, syncs other open tabs, and picks up a choice
 * made on the other address (kalavix.in ↔ admin.kalavix.in share the cookie) when a tab comes back.
 */
export function ThemeWatcher() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const t = readTheme();
      applyTheme(t);
      window.dispatchEvent(new CustomEvent("kx-theme", { detail: t }));
    };
    const onOs = () => readTheme() === "system" && applyTheme("system");
    const onStorage = (e: StorageEvent) => e.key === THEME_KEY && sync();
    const onVisible = () => document.visibilityState === "visible" && sync();
    mq.addEventListener("change", onOs);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mq.removeEventListener("change", onOs);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
