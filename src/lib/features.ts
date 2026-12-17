/**
 * On/off switches for whole features. Change a value, push, and redeploy.
 * aiDesign: the "AI Design" page and every link to it (navbar, footer, app menu, home tile, sitemap).
 * Turn it on once AI is set up (ANTHROPIC_API_KEY on the server).
 */
export const FEATURES = {
  aiDesign: false,
} as const;
