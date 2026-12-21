import { ImageResponse } from "next/og";
import { AppIconArt } from "@/lib/brand-art";

/** PNG app icons for the web app manifest (Android "Add to Home screen"): /app-icon/192, /app-icon/512. */
export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }];
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = (await params).size === "512" ? 512 : 192;
  return new ImageResponse(<AppIconArt size={n} />, { width: n, height: n, headers: { "Cache-Control": "public, max-age=604800" } });
}
