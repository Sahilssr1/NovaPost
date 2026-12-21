import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { poppinsBold } from "@/lib/og-fonts";

/**
 * Pictures used inside our emails (email apps can't show SVG, so these are PNG):
 *  /email-assets/logo    the Kalavix logo (mark + "kalavix" wordmark)
 *  /email-assets/banner  the branding banner at the top of emails
 */
const MARK = (k = "#7955E9", dot = "#FF6B4A") =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="240 165 370 492"><rect x="245" y="227" width="108" height="349" rx="8" fill="${k}"/><path d="M353 325 L507 172 Q511 168 515 172 L583 240 Q587 244 583 248 L431 402 L588.5 558.5 L511.5 635.5 L353 478 Z" fill="${k}"/><circle cx="550" cy="597" r="55" fill="${dot}"/></svg>`,
  )}`;

function Wordmark({ size, dark }: { size: number; dark?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.32 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={MARK(dark ? "#F8FAFC" : "#7955E9")} width={size * 0.9} height={size * 1.2} alt="" />
      <div style={{ display: "flex", fontFamily: "Poppins", fontWeight: 700, fontSize: size, letterSpacing: -size * 0.02, color: dark ? "#F8FAFC" : "#101828", lineHeight: 1 }}>
        kalavi<span style={{ color: dark ? "#FF6B4A" : "#7955E9" }}>x</span>
      </div>
    </div>
  );
}

/** Real photos (free Pexels photos already used on the home page, public/landing). */
const CARDS = [
  { photo: "diwali.jpg", t: "Diwali Offer", s: "Flat 30% off" },
  { photo: "wedding.jpg", t: "Wedding Invite", s: "Save the date" },
  { photo: "sweets.jpg", t: "Sweet Shop", s: "Buy 1 get 1" },
];
const photoCache = new Map<string, string>();
async function photo(file: string) {
  let d = photoCache.get(file);
  if (!d) {
    d = `data:image/jpeg;base64,${(await readFile(path.join(process.cwd(), "public", "landing", file))).toString("base64")}`;
    photoCache.set(file, d);
  }
  return d;
}

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const font = await poppinsBold();
  const fonts = font ? [{ name: "Poppins", data: font, weight: 700 as const, style: "normal" as const }] : undefined;
  const headers = { "Cache-Control": "public, max-age=86400" };

  if (name === "logo") {
    // drawn at 2× for sharp phones; the email shows it 180 × 48
    return new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "#ffffff" }}>
        <Wordmark size={62} />
      </div>,
      { width: 360, height: 96, fonts, headers },
    );
  }

  if (name === "banner") {
    const cards = await Promise.all(CARDS.map(async (c) => ({ ...c, src: await photo(c.photo) })));
    // shown 600 × 220 in the email
    return new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(120deg,#14102B 0%,#2A1D66 60%,#4A2FC0 100%)", borderRadius: 24, padding: "48px 56px", color: "#fff" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 680 }}>
          <span style={{ fontFamily: "Poppins", fontWeight: 700, fontSize: 52, lineHeight: 1.12 }}>Design posts that</span>
          <span style={{ fontFamily: "Poppins", fontWeight: 700, fontSize: 52, lineHeight: 1.12 }}>
            bring <span style={{ color: "#FFD447", marginLeft: 14 }}>customers</span>
          </span>
          <span style={{ marginTop: 18, fontSize: 24, color: "rgba(255,255,255,0.8)" }}>Festival wishes · shop offers · invites</span>
        </div>
        <div style={{ display: "flex", flex: 1, position: "relative" }}>
          {cards.map((c, i) => (
            <div key={c.t} style={{ position: "absolute", left: i * 126, top: 4 + (i % 2) * 36, width: 136, height: 290, borderRadius: 20, overflow: "hidden", display: "flex", border: "3px solid rgba(255,255,255,0.9)", transform: `rotate(${(i - 1) * 4}deg)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} width={136} height={290} alt="" style={{ position: "absolute", left: 0, top: 0, width: 136, height: 290, objectFit: "cover" }} />
              <div style={{ position: "absolute", left: 0, top: 0, width: 136, height: 290, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 12, background: "linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,0.78) 100%)" }}>
                <span style={{ fontFamily: "Poppins", fontWeight: 700, fontSize: 19, lineHeight: 1.05 }}>{c.t}</span>
                <span style={{ marginTop: 3, fontSize: 14, color: "rgba(255,255,255,0.9)" }}>{c.s}</span>
              </div>
            </div>
          ))}
        </div>
      </div>,
      { width: 1200, height: 440, fonts, headers },
    );
  }

  return new Response("Not found", { status: 404 });
}
