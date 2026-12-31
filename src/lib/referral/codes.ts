import "server-only";
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import type { Program } from "./rules";

/** No 0/O, 1/I/L: codes are read out loud and typed by hand. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const START: Record<Program, string> = { REFER: "KALAVIX", AFFILIATE: "PARTNER", AMBASSADOR: "AMBASSADOR" };
const make = (p: Program) => START[p] + Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

/** The user's code for a programme; made on first use. */
export async function ensureCode(userId: string, program: Program = "REFER") {
  const where = { userId_program: { userId, program } };
  const have = await prisma.referralCode.findUnique({ where });
  if (have) return have;
  for (let i = 0; ; i++) {
    try {
      return await prisma.referralCode.create({ data: { userId, program, code: make(program) } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") || i > 5) throw e;
      const now = await prisma.referralCode.findUnique({ where }); // made by another request at the same moment
      if (now) return now;
    }
  }
}

/** Gives a code to accounts from before the programme started. */
export async function codesForAll(take = 500) {
  const users = await prisma.user.findMany({ where: { status: { not: "DELETED" }, referralCodes: { none: { program: "REFER" } } }, select: { id: true }, take });
  for (const u of users) await ensureCode(u.id);
  return users.length;
}
