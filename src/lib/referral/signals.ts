import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { clientIp } from "../rate-limit";
import { mailTeam } from "../creators";
import { codeOf } from "./secret";
import { FLAG_TEXT } from "./rules";

/**
 * Signs that two accounts belong to one person. Saved only as keyed one-way codes and deleted after 180 days without use.
 * They never close an account. An internet address alone never holds a reward either: many mobile customers share one.
 */
type Kind = "IP" | "DEVICE" | "PHONE" | "PAYER";
export const SIGNAL_DAYS = 180;
export const DEVICE_COOKIE = "kx_did";
export const deviceCookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: SIGNAL_DAYS * 86_400 };
export const newDevice = () => randomBytes(18).toString("base64url");
export const validDevice = (v?: string) => (v && /^[\w-]{24}$/.test(v) ? v : null);

/** An IPv6 connection owns a whole /64 block, so only that part says something. */
const net = (ip: string) => (ip.includes(":") && !ip.includes(".") ? ip.split(":").slice(0, 4).join(":") : ip);
export const ipCode = (req: Request) => {
  const ip = clientIp(req);
  return ip === "local" ? null : codeOf("ip", net(ip));
};
const phoneDigits = (v?: string | null) => {
  const d = (v ?? "").replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(d) && !/^(\d)\1{9}$/.test(d) ? d : null;
};

async function save(userId: string, kind: Kind, hash: string | null) {
  if (!hash) return;
  await prisma.accountSignal.upsert({ where: { userId_kind_hash: { userId, kind, hash } }, create: { userId, kind, hash }, update: { lastSeenAt: new Date() } });
}

/** Remembers the browser and connection of a login, a sign-up or an order. Never throws. */
export async function saveSignals(userId: string, req: Request, device: string | null) {
  try {
    await save(userId, "IP", ipCode(req));
    if (device) await save(userId, "DEVICE", codeOf("device", device));
  } catch (e) {
    console.warn("[referral] signals not saved:", (e as Error).message);
  }
}

/** Who paid, as Razorpay reports it: only one-way codes of the UPI ID and the phone number are kept. Never throws. */
export async function savePayer(userId: string, razorpayPaymentId: string | null) {
  if (!razorpayPaymentId || !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return;
  try {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`, { headers: { Authorization: `Basic ${auth}` }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!res.ok) return;
    const p = (await res.json()) as { vpa?: string | null; contact?: string | null };
    if (p.vpa) await save(userId, "PAYER", codeOf("payer", p.vpa.trim().toLowerCase()));
    const phone = phoneDigits(p.contact);
    if (phone) await save(userId, "PHONE", codeOf("phone", phone));
  } catch {
    /* the reward doesn't depend on it */
  }
}

/** Phone numbers people typed in their profile or partner application. */
async function savePhones(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { profile: { select: { phone: true } }, partnerProfiles: { select: { phone: true } } } });
  for (const p of [u?.profile?.phone, ...(u?.partnerProfiles.map((x) => x.phone) ?? [])]) {
    const phone = phoneDigits(p);
    if (phone) await save(userId, "PHONE", codeOf("phone", phone));
  }
}

/* ---------- checking an invite ---------- */

export type Flag = { code: string; note?: string };
/** 100 = the invite can't count · 50 or more = an admin looks first · less = only shown to the admin. */
const WEIGHT: Record<string, number> = { SAME_MAILBOX: 100, REPEAT_SIGNUP: 100, SAME_DEVICE: 60, SAME_PHONE: 60, SAME_PAYER: 80, OTHER_ACCOUNT_DEVICE: 50, OTHER_ACCOUNT_PAYER: 60, BURST: 50, SAME_IP: 20, BUSY_IP: 15 };
export const REVIEW_FROM = 50;
export const weightOf = (f: Flag) => WEIGHT[f.code] ?? 0;

export async function signalFlags(referredId: string, referrerId: string): Promise<Flag[]> {
  await savePhones(referredId);
  await savePhones(referrerId);
  const mine = await prisma.accountSignal.findMany({ where: { userId: referredId } });
  if (!mine.length) return [];
  const others = await prisma.accountSignal.findMany({ where: { userId: { not: referredId }, OR: mine.map((s) => ({ kind: s.kind, hash: s.hash })) }, select: { userId: true, kind: true, createdAt: true }, take: 500 });
  const by = (kind: Kind) => others.filter((o) => o.kind === kind);
  const inviter = (kind: Kind) => by(kind).some((o) => o.userId === referrerId);
  const flags: Flag[] = [];
  if (inviter("DEVICE")) flags.push({ code: "SAME_DEVICE" });
  else if (by("DEVICE").length) flags.push({ code: "OTHER_ACCOUNT_DEVICE" });
  if (inviter("PHONE")) flags.push({ code: "SAME_PHONE" });
  if (inviter("PAYER")) flags.push({ code: "SAME_PAYER" });
  // the same payer behind other customers of the same inviter
  const payers = [...new Set([...by("PAYER"), ...by("PHONE")].map((o) => o.userId).filter((u) => u !== referrerId))];
  if (payers.length && (await prisma.referral.count({ where: { referrerId, referredId: { in: payers } } }))) flags.push({ code: "OTHER_ACCOUNT_PAYER" });
  if (inviter("IP")) flags.push({ code: "SAME_IP" });
  if (new Set(by("IP").filter((o) => o.createdAt.getTime() > Date.now() - 86_400_000).map((o) => o.userId)).size >= 5) flags.push({ code: "BUSY_IP" });
  return flags;
}

/** Adds new signs to an invite. Enough of them (never the connection alone) puts it on hold for an admin. */
export async function addFlags(referralId: string, found: Flag[]) {
  const r = await prisma.referral.findUnique({ where: { id: referralId } });
  if (!r || r.review === "BLOCKED") return;
  const have = r.flags as unknown as Flag[];
  const fresh = found.filter((f) => !have.some((h) => h.code === f.code));
  if (!fresh.length) return;
  const flags = [...have, ...fresh];
  const risk = Math.min(100, flags.reduce((n, f) => n + weightOf(f), 0));
  // someone an admin already cleared is only held again for a new strong sign
  const hold = r.review === "NONE" ? risk >= REVIEW_FROM : r.review === "CLEARED" && fresh.some((f) => weightOf(f) >= REVIEW_FROM);
  await prisma.referral.update({ where: { id: r.id }, data: { flags: flags as unknown as Prisma.InputJsonValue, risk, ...(hold ? { review: "FLAGGED" } : {}) } });
  if (hold) void mailTeam("An invite needs a check", "An invite was put on hold", [`Reason: ${flags.map((f) => FLAG_TEXT[f.code] ?? f.code).join("; ")}.`, "No reward or commission is given until you decide."], "Admin → Referrals & affiliates → Fraud check").catch(() => undefined);
}

export const forgetOldSignals = () => prisma.accountSignal.deleteMany({ where: { lastSeenAt: { lt: new Date(Date.now() - SIGNAL_DAYS * 86_400_000) } } });
