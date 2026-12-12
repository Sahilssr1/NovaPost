import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

/** Admin-controlled feature flags (stored in the Setting table). */
export type FeatureFlags = {
  aiPoster: boolean;
  aiCaptions: boolean;
  aiText: boolean;
  aiBackgroundRemoval: boolean;
  signupsOpen: boolean;
};

const DEFAULT_FLAGS: FeatureFlags = { aiPoster: true, aiCaptions: true, aiText: true, aiBackgroundRemoval: true, signupsOpen: true };

export async function getFlags(): Promise<FeatureFlags> {
  const row = await prisma.setting.findUnique({ where: { key: "flags" } });
  return { ...DEFAULT_FLAGS, ...((row?.value as Partial<FeatureFlags>) ?? {}) };
}

export async function setFlags(patch: Partial<FeatureFlags>) {
  const next = { ...(await getFlags()), ...patch };
  await prisma.setting.upsert({ where: { key: "flags" }, update: { value: next as Prisma.InputJsonValue }, create: { key: "flags", value: next as Prisma.InputJsonValue } });
  return next;
}

export type Testimonial = { name: string; role: string; quote: string; city?: string };

/** Testimonials are entered by admins (Admin → Settings) — never auto-generated. */
export async function getTestimonials(): Promise<Testimonial[]> {
  const row = await prisma.setting.findUnique({ where: { key: "testimonials" } });
  return Array.isArray(row?.value) ? (row.value as Testimonial[]) : [];
}

export async function setTestimonials(list: Testimonial[]) {
  await prisma.setting.upsert({ where: { key: "testimonials" }, update: { value: list as unknown as Prisma.InputJsonValue }, create: { key: "testimonials", value: list as unknown as Prisma.InputJsonValue } });
}
