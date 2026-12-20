import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { getOwnedDesign } from "@/lib/designs";
import { appUrl } from "@/lib/site-url";

type Ctx = { params: Promise<{ id: string }> };

const view = (d: { shared: boolean; shareToken: string | null }) => ({ shared: d.shared, url: d.shareToken ? `${appUrl()}/s/${d.shareToken}` : null });

/** The design's view link and whether it is on. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  return ok(view(await getOwnedDesign(user.id, (await params).id)));
});

/** Turns the view link on (makes one the first time) or off. Turning it off makes the old link stop working. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const { shared } = await parseBody(req, z.object({ shared: z.boolean() }));
  const d = await getOwnedDesign(user.id, (await params).id);
  const updated = await prisma.design.update({
    where: { id: d.id },
    data: { shared, shareToken: d.shareToken ?? randomBytes(12).toString("base64url") },
    select: { shared: true, shareToken: true },
  });
  return ok(view(updated));
});
