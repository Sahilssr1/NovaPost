import { ImageResponse } from "next/og";
import { MARK_SVG } from "@/lib/brand-art";

/** The picture WhatsApp, Facebook and X show when someone shares a kalavix.in link. */
export const alt = "Kalavix: festival posts, shop offers and invites in minutes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CARDS = [
  { bg: "linear-gradient(160deg,#FFB347,#FF6B4A)", t: "Diwali Offer", s: "Flat 30% off" },
  { bg: "linear-gradient(160deg,#7955E9,#4A2FB8)", t: "Grand Opening", s: "This Sunday" },
  { bg: "linear-gradient(160deg,#2BB673,#11805A)", t: "Eid Mubarak", s: "Warm wishes" },
];

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg,#14102B 0%,#241A57 55%,#3A2390 100%)", color: "#fff", padding: 64, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={MARK_SVG()} width={76} height={76} alt="" />
            <span style={{ fontSize: 52, fontWeight: 800, letterSpacing: -1 }}>kalavix</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.5 }}>Festival posts, shop offers & invites in minutes</span>
            <span style={{ marginTop: 22, fontSize: 28, color: "rgba(255,255,255,0.75)" }}>Add your logo and number in one click.</span>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            {["Free to start", "Hindi & English", "WhatsApp ready"].map((c) => (
              <span key={c} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.12)", fontSize: 24, fontWeight: 700 }}>{c}</span>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, position: "relative", marginLeft: 24 }}>
          {CARDS.map((c, i) => (
            <div
              key={c.t}
              style={{
                position: "absolute", left: 10 + i * 128, top: 60 + (i % 2) * 50, width: 168, height: 330, borderRadius: 24, background: c.bg,
                display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 18, boxShadow: "0 30px 60px rgba(0,0,0,0.45)", transform: `rotate(${(i - 1) * 4}deg)`,
              }}
            >
              <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.05 }}>{c.t}</span>
              <span style={{ marginTop: 6, fontSize: 17, color: "rgba(255,255,255,0.85)" }}>{c.s}</span>
              <span style={{ marginTop: 18, display: "flex", height: 26, borderRadius: 999, background: "rgba(255,255,255,0.92)", width: 110 }} />
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
