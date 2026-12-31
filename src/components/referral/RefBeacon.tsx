"use client";
import { useEffect } from "react";
import { cleanCode } from "@/lib/referral/rules";

/** Counts the opening of an invite link (?ref=CODE). The server checks the code and counts each visitor once a day. */
export function RefBeacon() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const code = cleanCode(q.get("ref") ?? "");
    if (!code) return;
    const key = `kx-ref-${code}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch("/api/referral/click", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, via: q.get("via") ?? "" }), keepalive: true }).catch(() => undefined);
  }, []);
  return null;
}
