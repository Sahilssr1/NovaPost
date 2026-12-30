import { z } from "zod";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { refundInfo, refundPayment } from "@/lib/refund";

/** Full admins only: what a payment still has to refund (`check`), and the refund itself. */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const b = await parseBody(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("check"), paymentId: z.string().max(60) }),
    z.object({
      action: z.literal("refund"),
      paymentId: z.string().max(60),
      amountPaise: z.number().int().min(100, "The smallest refund is ₹1."),
      refundedBefore: z.number().int().min(0),
      credits: z.number().int().min(0).default(0),
      reason: z.string().trim().min(3, "Write a short reason.").max(300),
      key: z.string().regex(/^[\w-]{16,64}$/),
    }),
  ]));
  return ok(b.action === "check" ? await refundInfo(b.paymentId) : await refundPayment(admin, b));
});
