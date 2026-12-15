/* eslint-disable no-console */
import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CATEGORIES, CREDIT_PACKS, FESTIVALS, INDUSTRIES, LANGUAGES, LICENSES, PLANS } from "./catalog";
import { generateDesign, PALETTES, type LayoutKey, type TemplateContent } from "../src/lib/design/generator";
import { FORMAT_MAP } from "../src/lib/design/formats";

const prisma = new PrismaClient();

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

type TemplateSpec = {
  slug: string;
  title: string;
  description: string;
  format: string;
  layout: LayoutKey;
  palette: string;
  content: TemplateContent;
  category: string;
  industry?: string;
  festival?: string;
  lang: "en" | "hi";
  tags: string[];
  video?: boolean;
  footer?: boolean;
};

function buildSpecs(): TemplateSpec[] {
  const specs: TemplateSpec[] = [];

  // Festivals & important days: 4–5 originals each
  for (const fest of FESTIVALS) {
    const cat = fest.category ?? "festival";
    const tags = [fest.name.toLowerCase(), fest.type.toLowerCase(), "greeting", "wishes"];
    const base = { category: cat, festival: fest.slug, palette: fest.palette, tags };
    const en: TemplateContent = { ...fest.en, motif: fest.motif };
    const hi: TemplateContent = { ...fest.hi, motif: fest.motif, hindi: true };
    const altPalette = ["indigoCoral", "royal", "charcoal", "sunrise"][hash(fest.slug) % 4];
    specs.push(
      { ...base, slug: `${fest.slug}-greeting`, title: `${fest.name} Greeting`, description: `${fest.name} wishes post with your business details.`, format: "festival-greeting", layout: "sunburst", content: en, lang: "en" },
      { ...base, slug: `${fest.slug}-frame`, title: `${fest.name} Elegant Frame`, description: `Elegant framed ${fest.name} wish.`, format: "instagram-post", layout: "frame", content: en, lang: "en", palette: fest.palette === "tricolor" ? "cream" : altPalette },
      { ...base, slug: `${fest.slug}-story`, title: `${fest.name} Story`, description: `Vertical ${fest.name} story for Instagram & WhatsApp.`, format: "whatsapp-status", layout: "spotlight", content: en, lang: "en" },
      { ...base, slug: `${fest.slug}-hindi`, title: `${fest.nameHi} — शुभकामना पोस्ट`, description: `${fest.name} Hindi greeting.`, format: "festival-greeting", layout: hash(fest.slug) % 2 ? "spotlight" : "sunburst", content: hi, lang: "hi", tags: [...tags, "hindi"] },
    );
    if (hash(fest.slug) % 3 === 0 || ["diwali-2027", "holi-2027", "independence-day-2027", "christmas-2026", "new-year-2027", "eid-ul-fitr-2027", "ganesh-chaturthi-2027"].includes(fest.slug)) {
      specs.push({ ...base, slug: `${fest.slug}-reel`, title: `${fest.name} Animated Reel`, description: `Animated ${fest.name} reel — export as video.`, format: "reel", layout: "sunburst", content: en, lang: "en", video: true, tags: [...tags, "video", "reel"] });
    }
  }

  // Business categories: 4 English copy variants × formats + Hindi + banner + video
  const bizLayouts: [string, LayoutKey][] = [["business-poster", "bold"], ["instagram-post", "split"], ["instagram-story", "card"], ["instagram-portrait", "arch"]];
  for (const ind of INDUSTRIES) {
    const tags = [ind.name.toLowerCase(), ind.slug, "business", "promotion"];
    ind.copy.forEach((copy, i) => {
      const [format, layout] = bizLayouts[i % bizLayouts.length];
      specs.push({
        slug: `${ind.slug}-${i + 1}`, title: `${ind.name}: ${copy.headline}`, description: copy.sub, format, layout,
        palette: ind.palettes[i % ind.palettes.length], content: { ...copy, icon: ind.icon },
        category: copy.badge ? "offers" : "business", industry: ind.slug, lang: "en", tags: [...tags, copy.kicker?.toLowerCase() ?? ""].filter(Boolean),
      });
    });
    specs.push({ slug: `${ind.slug}-hindi`, title: `${ind.nameHi}: ${ind.hi.headline}`, description: ind.hi.sub, format: "business-poster", layout: "bold", palette: ind.palettes[0], content: { ...ind.hi, icon: ind.icon, hindi: true }, category: "offers", industry: ind.slug, lang: "hi", tags: [...tags, "hindi"] });
    specs.push({ slug: `${ind.slug}-facebook`, title: `${ind.name} Facebook Ad`, description: ind.copy[0].sub, format: "facebook-post", layout: "spotlight", palette: ind.palettes[1 % ind.palettes.length], content: { ...ind.copy[0], icon: ind.icon }, category: "business", industry: ind.slug, lang: "en", tags });
    specs.push({ slug: `${ind.slug}-banner`, title: `${ind.name} Shop Banner`, description: `Wide banner for ${ind.name.toLowerCase()}.`, format: "banner", layout: "split", palette: ind.palettes[2 % ind.palettes.length], content: { ...ind.copy[1], icon: ind.icon }, category: "business", industry: ind.slug, lang: "en", tags: [...tags, "banner"] });
    specs.push({ slug: `${ind.slug}-card`, title: `${ind.name} Visiting Card`, description: `Visiting card for ${ind.name.toLowerCase()}.`, format: "visiting-card", layout: "card", palette: ind.palettes[0], content: { headline: "Your Business Name", sub: ind.copy[0].sub, icon: ind.icon, body: "+91 98765 43210\nhello@yourbusiness.in" }, category: "visiting-card", industry: ind.slug, lang: "en", tags: [...tags, "visiting card"], footer: false });
    specs.push({ slug: `${ind.slug}-reel`, title: `${ind.name} Promo Reel`, description: `Animated promo for ${ind.name.toLowerCase()}.`, format: "video-post", layout: "bold", palette: ind.palettes[0], content: { ...ind.copy[0], icon: ind.icon }, category: "video", industry: ind.slug, lang: "en", video: true, tags: [...tags, "video", "reel"] });
  }

  // Everyday & utility collections
  const extra: Omit<TemplateSpec, "slug">[] = [
    { title: "Good Morning Sunshine", description: "Daily good-morning wish.", format: "instagram-post", layout: "sunburst", palette: "sunrise", content: { kicker: "Rise & shine", headline: "Good Morning", sub: "Start your day with a smile", motif: "sun" }, category: "greetings", lang: "en", tags: ["good morning", "daily"] },
    { title: "सुप्रभात", description: "Hindi good-morning wish.", format: "whatsapp-status", layout: "spotlight", palette: "saffron", content: { kicker: "नया दिन", headline: "सुप्रभात", sub: "आपका दिन मंगलमय हो", motif: "sun", hindi: true }, category: "greetings", lang: "hi", tags: ["good morning", "suprabhat", "hindi"] },
    { title: "Good Night", description: "Calm good-night wish.", format: "instagram-post", layout: "frame", palette: "royal", content: { kicker: "Sweet dreams", headline: "Good Night", sub: "Rest well, tomorrow is a new beginning", motif: "moon" }, category: "greetings", lang: "en", tags: ["good night", "daily"] },
    { title: "Happy Birthday Wishes", description: "Colourful birthday post.", format: "instagram-post", layout: "spotlight", palette: "indigoCoral", content: { kicker: "Cheers to you", headline: "Happy Birthday!", sub: "Wishing you a year full of happiness", motif: "confetti" }, category: "greetings", lang: "en", tags: ["birthday"] },
    { title: "Happy Anniversary", description: "Anniversary wishes.", format: "instagram-post", layout: "frame", palette: "blush", content: { kicker: "Together forever", headline: "Happy Anniversary", sub: "Celebrating your beautiful journey", motif: "heart" }, category: "greetings", lang: "en", tags: ["anniversary"] },
    { title: "Thank You Customers", description: "Customer appreciation post.", format: "instagram-post", layout: "card", palette: "mintFresh", content: { headline: "Thank You for 1,000 Customers!", body: "Your trust keeps us going. Here's to many more happy customers together.", icon: "ph:hand-heart-fill" }, category: "business", lang: "en", tags: ["thank you", "milestone"] },
    { title: "Wedding Invitation", description: "Elegant wedding invite.", format: "invitation", layout: "frame", palette: "gold", content: { kicker: "Together with their families", headline: "Aarav & Diya", sub: "Request the pleasure of your company · 14 February 2027 · 7 PM", motif: "lotus" }, category: "invitation", lang: "en", tags: ["wedding", "shaadi"], footer: false },
    { title: "शादी का निमंत्रण", description: "Hindi wedding invitation.", format: "invitation", layout: "frame", palette: "diwali", content: { kicker: "शुभ विवाह", headline: "आरव संग दिया", sub: "आपकी उपस्थिति प्रार्थनीय है · 14 फ़रवरी 2027", motif: "mandala", hindi: true }, category: "invitation", lang: "hi", tags: ["wedding", "shaadi", "hindi"], footer: false },
    { title: "Birthday Party Invite", description: "Fun birthday party invitation.", format: "invitation", layout: "ticket", palette: "holi", content: { kicker: "You're invited", headline: "Riya Turns 7!", badge: "Sat · 5 PM", motif: "confetti" }, category: "invitation", lang: "en", tags: ["birthday", "party"], footer: false },
    { title: "Griha Pravesh Invitation", description: "Housewarming invitation.", format: "invitation", layout: "spotlight", palette: "saffron", content: { kicker: "Griha Pravesh", headline: "Our New Home", sub: "Join us for the puja & lunch · Sunday, 11 AM", motif: "diya" }, category: "invitation", lang: "en", tags: ["housewarming", "griha pravesh"], footer: false },
    { title: "Store Grand Opening", description: "Grand opening announcement.", format: "instagram-portrait", layout: "ticket", palette: "indigoCoral", content: { kicker: "Grand opening", headline: "We're Now Open!", badge: "Flat 20% OFF" }, category: "offers", lang: "en", tags: ["opening", "launch"] },
    { title: "Flash Sale Story", description: "Urgent flash sale story.", format: "instagram-story", layout: "bold", palette: "charcoal", content: { kicker: "Today only", headline: "Flash Sale", sub: "Hurry! Ends at midnight", badge: "50% OFF", cta: "Shop Now" }, category: "offers", lang: "en", tags: ["sale", "flash sale"] },
    { title: "We're Hiring", description: "Recruitment post.", format: "instagram-post", layout: "card", palette: "ocean", content: { headline: "We're Hiring!", body: "• Sales Executive\n• Store Manager\n• Delivery Partner\n\nSend your CV on WhatsApp", badge: "Apply today", icon: "ph:briefcase-fill" }, category: "hiring", lang: "en", tags: ["hiring", "jobs"] },
    { title: "भर्ती सूचना", description: "Hindi hiring post.", format: "instagram-post", layout: "card", palette: "sunrise", content: { headline: "भर्ती चालू है!", body: "• सेल्स एग्जीक्यूटिव\n• स्टोर मैनेजर\n• डिलीवरी पार्टनर", badge: "आज ही आवेदन करें", icon: "ph:briefcase-fill", hindi: true }, category: "hiring", lang: "hi", tags: ["hiring", "naukri", "hindi"] },
    { title: "Webinar Announcement", description: "Event / webinar promo.", format: "facebook-post", layout: "split", palette: "indigoCoral", content: { kicker: "Free webinar", headline: "Grow Your Business on Instagram", sub: "Saturday · 6 PM IST · Live on Zoom", cta: "Register Free" }, category: "business", lang: "en", tags: ["webinar", "event"] },
    { title: "YouTube: 5 Tips", description: "Bold YouTube thumbnail.", format: "youtube-thumbnail", layout: "bold", palette: "sunrise", content: { headline: "5 Tips to Double Sales", badge: "NEW", sub: "Watch till the end" }, category: "thumbnail", lang: "en", tags: ["youtube", "thumbnail"], footer: false },
    { title: "YouTube: Recipe", description: "Recipe video thumbnail.", format: "youtube-thumbnail", layout: "split", palette: "saffron", content: { kicker: "Easy recipe", headline: "Street-style Pav Bhaji", sub: "Ready in 20 minutes" }, category: "thumbnail", lang: "en", tags: ["youtube", "recipe", "food"], footer: false },
    { title: "YouTube: Vlog", description: "Travel vlog thumbnail.", format: "youtube-thumbnail", layout: "spotlight", palette: "ocean", content: { kicker: "Travel vlog", headline: "Ladakh on ₹15,000", icon: "ph:mountains-fill" }, category: "thumbnail", lang: "en", tags: ["youtube", "travel", "vlog"], footer: false },
    { title: "Pitch Deck Cover", description: "Presentation title slide.", format: "presentation", layout: "split", palette: "indigoCoral", content: { kicker: "Company overview", headline: "Building India's Next Big Brand", sub: "Investor presentation · 2027" }, category: "presentation", lang: "en", tags: ["presentation", "pitch"], footer: false },
    { title: "Quarterly Review Slide", description: "Clean report slide.", format: "presentation", layout: "spotlight", palette: "charcoal", content: { kicker: "Q1 review", headline: "Record Growth Quarter", sub: "Revenue up 42% year on year", icon: "ph:chart-line-up-fill" }, category: "presentation", lang: "en", tags: ["presentation", "report"], footer: false },
    { title: "Shop Flyer A4", description: "Printable A4 flyer.", format: "flyer", layout: "bold", palette: "sunrise", content: { kicker: "Grand sale", headline: "Everything Must Go", sub: "Clearance sale this weekend", badge: "70% OFF", cta: "Visit Us" }, category: "offers", lang: "en", tags: ["flyer", "print", "sale"] },
    { title: "Coaching Flyer A4", description: "Printable coaching flyer.", format: "flyer", layout: "card", palette: "indigoCoral", content: { headline: "Admissions Open", body: "• Class 9–12 Maths & Science\n• Small batches\n• Weekly tests & doubt sessions\n• Experienced faculty", badge: "Demo class free", icon: "ph:books-fill" }, category: "business", industry: "coaching", lang: "en", tags: ["flyer", "coaching"] },
    { title: "Motivational Quote", description: "Quote post.", format: "instagram-post", layout: "frame", palette: "charcoal", content: { kicker: "Monday motivation", headline: "Dream Big. Start Small.", sub: "Act now." , icon: "ph:quotes-fill" }, category: "greetings", lang: "en", tags: ["quote", "motivation"] },
    { title: "Customer Review Card", description: "Share a customer testimonial.", format: "instagram-post", layout: "card", palette: "cream", content: { headline: "“Best service in town!”", body: "★★★★★\n\nQuick, friendly and affordable. Highly recommended! — Happy customer", icon: "ph:star-fill" }, category: "business", lang: "en", tags: ["review", "testimonial"] },
  ];
  extra.forEach((e, i) => specs.push({ ...e, slug: `${e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "collection"}-${i + 1}` }));
  return specs;
}

async function main() {
  console.log("Seeding reference data…");
  for (const l of LANGUAGES) await prisma.language.upsert({ where: { code: l.code }, update: {}, create: { active: true, ...l } });
  for (const l of LICENSES) await prisma.license.upsert({ where: { code: l.code }, update: {}, create: l });
  for (const [i, c] of CATEGORIES.entries()) await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: { ...c, sortOrder: i } });
  for (const [i, ind] of INDUSTRIES.entries())
    await prisma.industry.upsert({ where: { slug: ind.slug }, update: {}, create: { slug: ind.slug, name: ind.name, nameHi: ind.nameHi, icon: ind.icon, color: ind.color, sortOrder: i } });
  for (const f of FESTIVALS)
    await prisma.festival.upsert({
      where: { slug: f.slug },
      update: {},
      create: { slug: f.slug, name: f.name, nameHi: f.nameHi, type: f.type, date: new Date(`${f.date}T00:00:00+05:30`), isTentative: !!f.tentative, region: f.region, description: f.en.sub, color: PALETTES[f.palette]?.bg },
    });
  for (const p of PLANS) await prisma.plan.upsert({ where: { code: p.code }, update: {}, create: { ...p, highlight: !!p.highlight } });
  for (const p of CREDIT_PACKS) await prisma.creditPack.upsert({ where: { code: p.code }, update: {}, create: { ...p, highlight: !!p.highlight } });

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@kalavix.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMe@123";
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: { email: adminEmail, name: "Kalavix Admin", role: "ADMIN", passwordHash: await bcrypt.hash(adminPassword, 12), profile: { create: {} } },
  });

  const license = await prisma.license.findUniqueOrThrow({ where: { code: "KALAVIX-ORIGINAL" } });
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  const inds = Object.fromEntries((await prisma.industry.findMany()).map((c) => [c.slug, c.id]));
  const fests = Object.fromEntries((await prisma.festival.findMany()).map((c) => [c.slug, c.id]));

  const specs = buildSpecs();
  console.log(`Generating ${specs.length} original templates…`);
  let created = 0;
  for (const spec of specs) {
    const exists = await prisma.template.findUnique({ where: { slug: spec.slug }, select: { id: true } });
    if (exists) continue;
    const fmt = FORMAT_MAP[spec.format];
    const design = generateDesign({
      width: fmt.width,
      height: fmt.height,
      layout: spec.layout,
      palette: PALETTES[spec.palette] ?? PALETTES.indigoCoral,
      content: spec.content,
      brandFooter: spec.footer !== false,
      animated: spec.video,
    });
    const h = hash(spec.slug);
    const tagNames = [...new Set(spec.tags.map((t) => t.trim()).filter(Boolean))];
    await prisma.template.create({
      data: {
        slug: spec.slug,
        title: spec.title,
        description: spec.description,
        format: spec.format,
        kind: spec.video ? "VIDEO" : "STATIC",
        width: fmt.width,
        height: fmt.height,
        design: design as unknown as Prisma.InputJsonValue,
        schemaVersion: 1,
        isPremium: h % 10 < 3,
        tier: h % 10 < 3 ? (h % 10 === 0 ? "EXCLUSIVE" : "PREMIUM") : "ESSENTIALS",
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - (h % 60) * 86400000),
        isFeatured: h % 11 === 0,
        isTrending: h % 7 === 0,
        popularity: h % 1000,
        categoryId: cats[spec.category],
        industryId: spec.industry ? inds[spec.industry] : undefined,
        festivalId: spec.festival ? fests[spec.festival] : undefined,
        languageCode: spec.lang,
        licenseId: license.id,
        createdById: admin.id,
        tags: {
          create: tagNames.map((name) => ({ tag: { connectOrCreate: { where: { name }, create: { name } } } })),
        },
      },
    });
    created++;
  }
  console.log(`Created ${created} templates (${specs.length - created} already existed).`);
  console.log(`Admin login: ${adminEmail} (password from SEED_ADMIN_PASSWORD)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
