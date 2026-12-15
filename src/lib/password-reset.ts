import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const RESET_TTL_MINUTES = 30;
export const newResetToken = () => randomBytes(32).toString("base64url");
export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");
