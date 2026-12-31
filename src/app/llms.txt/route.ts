import { searchTemplates, templateQuerySchema } from "@/lib/templates";
import { prisma } from "@/lib/db";
import { COMPANY, supportEmail } from "@/lib/business";
import { getCreditConfig } from "@/lib/credits";
import { formatIndia, indiaToday } from "@/lib/india-time";
import { formatINR } from "@/lib/plans";
import { appUrl } from "@/lib/site-url";
import { categoryPath, festivalPath, industryPath } from "@/lib/topics";
import { FAQS } from "@/components/marketing/Sections";

export const dynamic = "force-dynamic";

/** kalavix.in/llms.txt: a short, plain summary of the site for AI assistants (llmstxt.org). Prices and lists come from the database. */
export async function GET() {
  const base = appUrl();
  const live = { active: true, templates: { some: { status: "PUBLISHED" } } };
  const [festivals, industries, categories, plans, packs, credits, total] = await Promise.all([
    prisma.festival.findMany({ where: { ...live, date: { gte: indiaToday() } }, orderBy: { date: "asc" }, take: 25 }),
    prisma.industry.findMany({ where: live, orderBy: { sortOrder: "asc" } }),
    prisma.category.findMany({ where: live, orderBy: { sortOrder: "asc" } }),
    prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.creditPack.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getCreditConfig(),
    searchTemplates(templateQuerySchema.parse({}), undefined).then((r) => r.total),
  ]);
  const link = (name: string, path: string, note = "") => `- [${name}](${base}${path})${note && `: ${note}`}`;
  const email = supportEmail();
  const text = `# Kalavix

> Kalavix is an Indian online design tool. Shops, small businesses and families use it to make festival wishes, offer posters, invitations, visiting cards, WhatsApp status and reels in minutes, in Hindi and English.

- Works in the browser on phones and computers. Nothing to install.
- ${total} ready templates. Text, colours, photos and layout can all be changed.
- A brand kit adds the shop's logo, name and phone number to a design in one click.
- Downloads: PNG, JPG, PDF, transparent PNG and MP4 video, without a watermark.
- Designing and saving are free. Downloads use credits, and a new account gets ${credits.signupBonus} free credits.
- Run by ${COMPANY.name}, Patna, Bihar, India.${email ? ` Contact: ${email}` : ""}

## Main pages
${link("Templates", "/templates", "search all designs")}
${link("Festival calendar", "/festivals", "dates and designs for Indian festivals")}
${link("Business categories", "/business", "designs by type of business")}
${link("Pricing", "/pricing")}
${link("Help and FAQ", "/help")}
${link("Creator program", "/creators", "designers earn from their templates")}
${link("Refer, affiliate and ambassador programmes", "/partners", "invite friends for free credits, or earn commission as a partner")}
${link("About", "/about")}
${link("Contact", "/contact")}

## Prices (INR, including GST)
${plans.map((p) => `- ${p.name}: ${p.priceMonthlyPaise ? `${formatINR(p.priceMonthlyPaise)} per month` : "free"}`).join("\n")}
${packs.map((p) => `- ${p.credits + p.bonus} credits: ${formatINR(p.pricePaise)}, one-time, never expire`).join("\n")}

## Upcoming festivals
${festivals.map((f) => link(f.name, festivalPath(f.slug), `${formatIndia(f.date, { day: "numeric", month: "long", year: "numeric" })}${f.isTentative ? " (tentative)" : ""}`)).join("\n")}

## Businesses
${industries.map((i) => link(i.name, industryPath(i.slug))).join("\n")}

## Categories
${categories.map((c) => link(c.name, categoryPath(c.slug))).join("\n")}

## Common questions
${FAQS.map((f) => `### ${f.q}\n${f.a}`).join("\n\n")}

## Policies
${link("Privacy Policy", "/privacy")}
${link("Terms & Conditions", "/terms")}
${link("Cookie Policy", "/cookie-policy")}
${link("Disclaimer", "/disclaimer")}
${link("Refund & Cancellation Policy", "/refund-policy")}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
