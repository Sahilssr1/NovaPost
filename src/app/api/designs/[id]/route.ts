import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { getOwnedDesign, saveDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";
import { storage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  return ok({ design: d });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ title: z.string().trim().min(1).max(120).optional(), data: designDocSchema.optional() }));
  const d = await saveDesign(user.id, (await params).id, body);
  return ok({ design: { id: d.id, version: d.version, updatedAt: d.updatedAt, title: d.title } });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  await prisma.design.delete({ where: { id: d.id } });
  if (d.thumbnailUrl?.startsWith("/uploads/")) await storage.remove(d.thumbnailUrl.replace("/uploads/", ""));
  return ok({ ok: true });
});
