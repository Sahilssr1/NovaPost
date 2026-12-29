import "server-only";
import { appUrl } from "./site-url";

/** "Continue with Google" is on when both keys are set in .env. */
export const googleConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export { appUrl };
export const googleRedirectUri = () => `${appUrl()}/api/auth/google/callback`;

export const GOOGLE_STATE_COOKIE = "kx_google";

export { safeNext } from "./safe-next";
