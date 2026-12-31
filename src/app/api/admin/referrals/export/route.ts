import { z } from "zod";
import { apiAdmin, handler } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { indiaDay } from "@/lib/india-time";
import { viewQuery, viewSheet } from "@/lib/referral/admin";
import { seriesSheet } from "@/lib/referral/reports";
import { sheetResponse } from "@/lib/referral/sheet";
import { rangeSchema } from "@/lib/referral/stats";

/** A list or the daily numbers as CSV or Excel. POST, so a searched email doesn't end up in a web address. */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const raw = await req.json().catch(() => null);
  const { format, what } = z.object({ format: z.enum(["csv", "xlsx"]), what: z.enum(["list", "days"]) }).parse(raw);
  const b = viewQuery.parse(what === "days" ? { ...raw, view: "users" } : raw);
  const sheet = what === "days" ? await seriesSheet({ program: b.program || undefined }, rangeSchema.parse(b)) : await viewSheet(b);
  await logActivity(admin.id, "admin.referral.export", "report", what === "days" ? "days" : b.view, { format, rows: sheet.rows.length });
  return sheetResponse(sheet, format, `kalavix-${what === "days" ? "referral-report" : b.view}-${indiaDay()}`);
});
