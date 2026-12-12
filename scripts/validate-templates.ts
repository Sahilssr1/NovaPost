import { PrismaClient } from "@prisma/client";
import { designDocSchema } from "../src/lib/design/types";
const prisma = new PrismaClient();
(async () => {
  const ts = await prisma.template.findMany({ select: { slug: true, design: true } });
  let bad = 0;
  for (const t of ts) {
    const r = designDocSchema.safeParse(t.design);
    if (!r.success) { bad++; if (bad < 4) console.log(t.slug, JSON.stringify(r.error.issues.slice(0, 2))); }
  }
  console.log(`checked ${ts.length}, invalid ${bad}`);
  await prisma.$disconnect();
})();
