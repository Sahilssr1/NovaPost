import { z } from "zod";
import { apiAdmin, handler } from "@/lib/http";
import { mailFile } from "@/lib/mailbox";

const query = z.object({ folder: z.enum(["inbox", "sent"]), uid: z.coerce.number().int().min(1).max(4_294_967_295), index: z.coerce.number().int().min(0).max(500) });

/** Downloads a file from an email. Always a download, never opened as a page: anyone can send us any file. */
export const GET = handler(async (req: Request) => {
  await apiAdmin();
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
  const f = await mailFile(q.folder, q.uid, q.index);
  const name = f.name.replace(/[\r\n"\\/]/g, "_").slice(0, 150);
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
});
