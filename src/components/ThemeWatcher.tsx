"use client";
import { useEffect } from "react";
import { THEME_KEY, applyTheme, readTheme } from "@/lib/theme";

/** Follows the OS setting while "System" is chosen, and syncs other open tabs. */
export function ThemeWatcher() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onOs = () => readTheme() === "system" && applyTheme("system");
    const onStorage = (e: StorageEvent) => e.key === THEME_KEY && applyTheme(readTheme());
    mq.addEventListener("change", onOs);
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onOs);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
