import "server-only";
import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

/**
 * The mailbox behind an address: anything@gmail.com also receives any.thing+shop@gmail.com, so without this one person
 * could collect the free credits again and again. Only used to compare; people log in with the address they typed.
 */
export function mailbox(email: string) {
  const [local = "", host = ""] = email.trim().toLowerCase().split(/@(?=[^@]*$)/);
  const gmail = host === "gmail.com" || host === "googlemail.com";
  const box = local.split("+")[0] || local;
  return { box: gmail ? box.replace(/\./g, "") : box, hosts: gmail ? ["gmail.com", "googlemail.com"] : [host], gmail };
}
const mailboxAddress = (email: string) => {
  const m = mailbox(email);
  return `${m.box}@${m.hosts[0]}`;
};
/** Use with withLock around "check, then create the account", so two addresses of one mailbox can't both be first. */
export const welcomeKey = (email: string) => `welcome:${mailboxAddress(email)}`;

/**
 * The free welcome credits are given once per mailbox, also after the account was deleted.
 * A deleted account no longer holds its email, so deleting leaves only a keyed hash of it in the activity
 * log (not linked to any account): the address can't be read back from it, only compared at sign-up.
 */
export const WELCOME_USED = "credits.welcome-used";

const emailHash = (email: string) =>
  createHmac("sha256", process.env.AUTH_SECRET || "kalavix-dev-secret").update(`welcome:${email.trim().toLowerCase()}`).digest("hex");

/** Call while deleting an account that already got its welcome credits. */
export const rememberWelcomeUsed = (email: string): Prisma.ActivityLogUncheckedCreateInput => ({ userId: null, action: WELCOME_USED, entityType: "emailHash", entityId: emailHash(mailboxAddress(email)) });

/** True when an account with this mailbox already got the welcome credits (one that exists, or one that was deleted). */
export async function welcomeUsed(email: string) {
  // accounts deleted before the mailbox rule were remembered by their exact address
  if (await prisma.activityLog.count({ where: { action: WELCOME_USED, entityId: { in: [emailHash(email), emailHash(mailboxAddress(email))] } } })) return true;
  const { box, hosts, gmail } = mailbox(email);
  // the part before the first "+" or "@"
  const local = Prisma.sql`substr(email, 1, instr(replace(email, '@', '+'), '+') - 1)`;
  const [{ n }] = await prisma.$queryRaw<{ n: bigint | number }[]>`
    SELECT COUNT(*) AS n FROM User
    WHERE substr(email, instr(email, '@') + 1) IN (${Prisma.join(hosts)}) AND ${gmail ? Prisma.sql`replace(${local}, '.', '')` : local} = ${box}`;
  return Number(n) > 0;
}
