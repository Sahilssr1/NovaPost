import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { designToSvg, iconNamesIn } from "@/lib/design/svg";
import { getIcons } from "@/lib/icons";
import { embedFonts } from "@/lib/design/svg-fonts";
import type { DesignDoc } from "@/lib/design/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const d = await prisma.design.findFirst({ where: { id: (await params).id, userId: user.id }, select: { data: true } });
  if (!d) return new Response("Not found", { status: 404 });
  const doc = d.data as unknown as DesignDoc;
  const { svg } = await embedFonts(designToSvg(doc, { icons: await getIcons(iconNamesIn(doc)), maxWidth: 480 }), "latin");
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "private, max-age=30", "Content-Security-Policy": "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'" } });
}
