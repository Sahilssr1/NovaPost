import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type output } from "zod";
import { getCurrentUser, type CurrentUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export const ok = <T>(data: T, init?: ResponseInit) => NextResponse.json(data, init);

export function fail(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message, code: err.code, ...err.extra }, { status: err.status });
  if (err instanceof ZodError) return NextResponse.json({ error: "Please check the highlighted fields.", issues: err.flatten() }, { status: 422 });
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

/** Wraps a route handler with uniform error handling. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      return fail(e);
    }
  };
}

export async function parseBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<output<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}

export async function apiUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) throw new HttpError(401, "Please log in to continue.", "UNAUTHENTICATED");
  return u;
}

export async function apiStaff(): Promise<CurrentUser> {
  const u = await apiUser();
  if (u.role !== "ADMIN" && u.role !== "EDITOR") throw new HttpError(403, "Admin access required.", "FORBIDDEN");
  return u;
}

export async function apiAdmin(): Promise<CurrentUser> {
  const u = await apiUser();
  if (u.role !== "ADMIN") throw new HttpError(403, "Admin access required.", "FORBIDDEN");
  return u;
}
