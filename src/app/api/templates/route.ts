import { getCurrentUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { searchTemplates, templateQuerySchema } from "@/lib/templates";

export const GET = handler(async (req: Request) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const query = templateQuerySchema.parse(params);
  const user = await getCurrentUser();
  return ok(await searchTemplates(query, user?.id));
});
