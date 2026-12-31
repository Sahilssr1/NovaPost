import { z } from "zod";
import { HttpError, apiUser, handler } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { indiaDay } from "@/lib/india-time";
import { ownSheet, seriesSheet } from "@/lib/referral/reports";
import { PROGRAMS } from "@/lib/referral/rules";
import { sheetResponse } from "@/lib/referral/sheet";
import { rangeSchema } from "@/lib/referral/stats";

const query = z.object({ program: z.enum(PROGRAMS), what: z.enum(["days", "rows"]), format: z.enum(["csv", "xlsx"]), from: z.string().optional(), to: z.string().optional() });

/** The signed-in user's own report as a file. */
export const GET = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`referral-export:${user.id}`, 60, 3600_000).ok) throw new HttpError(429, "Too many downloads. Please try again in an hour.");
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
  const sheet = q.what === "days" ? await seriesSheet({ program: q.program, userId: user.id }, rangeSchema.parse(q)) : await ownSheet(user.id, q.program);
  return sheetResponse(sheet, q.format, `kalavix-${q.program.toLowerCase()}-${q.what === "days" ? "report" : "transactions"}-${indiaDay()}`);
});
