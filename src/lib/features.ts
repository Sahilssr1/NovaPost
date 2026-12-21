/**
 * On/off switches for whole features. Change a value, push, and redeploy.
 * aiDesign: the "AI Design" page and every link to it (navbar, footer, app menu, home tile, sitemap).
 * Turn it on once AI is set up (ANTHROPIC_API_KEY on the server).
 * teamSeats: shows plan lines about team seats (e.g. "3 team seats") on the pricing page.
 * Off until teams are built; plans still store their seat count.
 */
export const FEATURES = {
  aiDesign: false,
  teamSeats: false,
} as const;
