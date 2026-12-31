import "server-only";
import { cookies } from "next/headers";
import { HttpError } from "../http-error";
import { getReferralConfig } from "./config";
import { cleanCode } from "./rules";
import { REF_COOKIE, attachInvite, inviteFrom, packInvite, readInvite, usableCode } from "./engine";
import { DEVICE_COOKIE, deviceCookieOptions, newDevice, saveSignals, validDevice } from "./signals";
import { ensureCode } from "./codes";

/** The parts of the referral programme that need the request: the invite cookie and the browser's random number. */

/** The invite to remember until the account is made. A code typed by hand must exist; one from a link is just left out when it doesn't. */
export async function inviteForSignup(typed: unknown, strict = false): Promise<string | null> {
  const text = typeof typed === "string" ? typed.trim() : "";
  const cookie = (await cookies()).get(REF_COOKIE)?.value;
  if (strict && text) {
    const code = cleanCode(text);
    if (!code || !(await usableCode(code, await getReferralConfig()))) throw new HttpError(422, "We don't know this invite code. Check it, or leave the field empty.", "BAD_CODE");
  }
  const invite = inviteFrom(text, cookie);
  return invite && packInvite(invite);
}

/** The working invite someone arrived with (link or cookie), to show on the sign-up page. */
export async function openInvite(typed: unknown): Promise<{ code: string; credits: number } | null> {
  const invite = inviteFrom(typeof typed === "string" ? typed : "", (await cookies()).get(REF_COOKIE)?.value);
  const cfg = await getReferralConfig();
  const row = invite && (await usableCode(invite.code, cfg));
  return row ? { code: row.code, credits: row.program === "REFER" ? cfg.refer.friendCredits : 0 } : null;
}

/** Remembers this browser for the account (against people inviting themselves). */
export async function rememberDevice(userId: string, req: Request) {
  try {
    const jar = await cookies();
    const device = validDevice(jar.get(DEVICE_COOKIE)?.value) ?? newDevice();
    jar.set(DEVICE_COOKIE, device, deviceCookieOptions);
    await saveSignals(userId, req, device);
  } catch (e) {
    console.warn("[referral] browser not remembered:", (e as Error).message);
  }
}

/** Right after an account was made: its own code, its signs, and who invited it. Never throws. */
export async function afterSignup(user: { id: string; email: string }, from: { req: Request; invite: string | null; verified: boolean; repeat: boolean }) {
  await rememberDevice(user.id, from.req);
  await attachInvite(user, readInvite(from.invite), from);
  await ensureCode(user.id).catch((e) => console.error("[referral] code not made:", (e as Error).message));
  if (from.invite) (await cookies()).delete(REF_COOKIE);
}
