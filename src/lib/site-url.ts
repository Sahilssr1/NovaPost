/** Public site address from APP_URL, without a trailing slash. Safe on server and edge. */
export const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
