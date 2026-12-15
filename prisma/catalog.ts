import type { MotifKey } from "../src/lib/design/motifs";

/**
 * Seed catalogue. Lunar-calendar dates are marked tentative (they can shift by
 * a day by region / moon sighting) and are editable from Admin → Festivals.
 */

export const LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", active: false },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", active: false },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", active: false },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", active: false },
];

export const LICENSES = [
  { code: "KALAVIX-ORIGINAL", name: "Kalavix Original Content Licence", commercialUse: true, requiresAttribution: false, allowsModification: true, notes: "Designed in-house for Kalavix. Subscribers may use, edit and publish designs made from these templates commercially. Templates themselves may not be resold or redistributed as templates." },
  { code: "CC0-1.0", name: "Creative Commons Zero 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "PDM-1.0", name: "Public Domain Mark 1.0", url: "https://creativecommons.org/publicdomain/mark/1.0/", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "CC-BY-4.0", name: "Creative Commons Attribution 4.0", url: "https://creativecommons.org/licenses/by/4.0/", commercialUse: true, requiresAttribution: true, allowsModification: true },
  { code: "CC-BY-SA-4.0", name: "Creative Commons Attribution-ShareAlike 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/", commercialUse: true, requiresAttribution: true, allowsModification: true, notes: "Adaptations must be shared under the same licence." },
  { code: "CC-BY-NC-4.0", name: "Creative Commons Attribution-NonCommercial 4.0", url: "https://creativecommons.org/licenses/by-nc/4.0/", commercialUse: false, requiresAttribution: true, allowsModification: true, notes: "Not usable in business/promotional designs." },
  { code: "OFL-1.1", name: "SIL Open Font License 1.1", url: "https://openfontlicense.org", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "APACHE-2.0", name: "Apache License 2.0", url: "https://www.apache.org/licenses/LICENSE-2.0", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "ISC", name: "ISC License", url: "https://opensource.org/license/isc-license-txt", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "MIT", name: "MIT License", url: "https://opensource.org/license/mit", commercialUse: true, requiresAttribution: false, allowsModification: true },
  { code: "PIXABAY", name: "Pixabay Content License", url: "https://pixabay.com/service/license-summary/", commercialUse: true, requiresAttribution: false, allowsModification: true, notes: "Cannot be sold or distributed unaltered; no use in trademarks." },
  { code: "UNSPLASH", name: "Unsplash License", url: "https://unsplash.com/license", commercialUse: true, requiresAttribution: false, allowsModification: true, notes: "API guidelines require photographer attribution and hotlink tracking." },
  { code: "PEXELS", name: "Pexels License", url: "https://www.pexels.com/license/", commercialUse: true, requiresAttribution: false, allowsModification: true, notes: "Cannot sell unaltered copies." },
  { code: "USER-UPLOAD", name: "User-supplied content", commercialUse: true, requiresAttribution: false, allowsModification: true, notes: "Uploader confirms they hold the rights." },
];

export const CATEGORIES = [
  { slug: "festival", name: "Festival Posts", nameHi: "त्योहार पोस्ट", icon: "Sparkles", color: "#FF665A" },
  { slug: "business", name: "Business Promotion", nameHi: "बिज़नेस प्रमोशन", icon: "Store", color: "#3328A5" },
  { slug: "offers", name: "Sale & Offers", nameHi: "सेल और ऑफ़र", icon: "BadgePercent", color: "#FFD447" },
  { slug: "greetings", name: "Daily Wishes", nameHi: "रोज़ाना शुभकामनाएँ", icon: "Sun", color: "#B9EBD5" },
  { slug: "days", name: "Important Days", nameHi: "महत्वपूर्ण दिवस", icon: "CalendarHeart", color: "#FF9F43" },
  { slug: "invitation", name: "Invitations", nameHi: "निमंत्रण", icon: "Mail", color: "#C2185B" },
  { slug: "hiring", name: "We're Hiring", nameHi: "भर्ती", icon: "Briefcase", color: "#0A6EBD" },
  { slug: "visiting-card", name: "Visiting Cards", nameHi: "विज़िटिंग कार्ड", icon: "IdCard", color: "#171923" },
  { slug: "thumbnail", name: "Thumbnails", nameHi: "थंबनेल", icon: "Youtube", color: "#FF3D3D" },
  { slug: "presentation", name: "Presentations", nameHi: "प्रेज़ेंटेशन", icon: "Presentation", color: "#3328A5" },
  { slug: "video", name: "Video & Reels", nameHi: "वीडियो और रील्स", icon: "Clapperboard", color: "#7B2FF7" },
];

type IndustryCopy = { headline: string; sub: string; badge?: string; cta?: string; kicker?: string; body?: string };
export type IndustrySeed = {
  slug: string;
  name: string;
  nameHi: string;
  icon: string;
  color: string;
  palettes: string[];
  copy: IndustryCopy[];
  hi: IndustryCopy;
};

export const INDUSTRIES: IndustrySeed[] = [
  { slug: "restaurants", name: "Restaurants", nameHi: "रेस्टोरेंट", icon: "ph:fork-knife-fill", color: "#FF665A", palettes: ["sunrise", "charcoal", "saffron"],
    copy: [
      { kicker: "Weekend special", headline: "Taste the Tradition", sub: "Authentic thalis, cooked fresh every day", badge: "20% OFF", cta: "Order Now" },
      { kicker: "New on the menu", headline: "Biryani Fest", sub: "Hyderabadi · Lucknowi · Kolkata", badge: "Buy 1 Get 1", cta: "Book a Table" },
      { kicker: "Free home delivery", headline: "Hot & Fresh at Your Door", sub: "Order on WhatsApp in 2 taps", cta: "WhatsApp Us", body: "• Free delivery above ₹299\n• Pure veg kitchen\n• Open 11am – 11pm" },
      { kicker: "Party orders", headline: "Celebrate with Us", sub: "Birthday & corporate packages", badge: "Packages from ₹499", cta: "Enquire" },
    ],
    hi: { kicker: "आज का स्पेशल", headline: "घर जैसा स्वाद", sub: "रोज़ ताज़ा बनी थाली", badge: "20% छूट", cta: "अभी ऑर्डर करें" } },
  { slug: "real-estate", name: "Real Estate", nameHi: "रियल एस्टेट", icon: "ph:buildings-fill", color: "#3328A5", palettes: ["indigoCoral", "gold", "ocean"],
    copy: [
      { kicker: "New launch", headline: "Your Dream Home Awaits", sub: "2 & 3 BHK apartments near metro", badge: "Book @ ₹51,000", cta: "Site Visit" },
      { kicker: "Ready to move", headline: "Luxury Living, Smart Price", sub: "RERA approved · Bank loans available", cta: "Call Now", body: "• Clubhouse & pool\n• 24×7 security\n• Possession in 30 days" },
      { kicker: "Plots available", headline: "Invest in Land", sub: "Gated layout · Clear titles", badge: "Limited plots", cta: "Enquire" },
      { kicker: "Open house", headline: "Visit This Sunday", sub: "Sample flat open 10am – 6pm", cta: "Get Directions" },
    ],
    hi: { kicker: "नया प्रोजेक्ट", headline: "अपना सपनों का घर", sub: "2 और 3 BHK फ्लैट मेट्रो के पास", badge: "बुकिंग ₹51,000", cta: "साइट विज़िट" } },
  { slug: "healthcare", name: "Hospitals & Healthcare", nameHi: "हॉस्पिटल और हेल्थकेयर", icon: "ph:first-aid-kit-fill", color: "#0A84FF", palettes: ["medical", "mintFresh", "ocean"],
    copy: [
      { kicker: "Free health camp", headline: "Your Health Comes First", sub: "BP · Sugar · ECG check-up", badge: "Free", cta: "Register" },
      { kicker: "24×7 emergency", headline: "Care You Can Trust", sub: "Experienced doctors, modern ICU", cta: "Call Ambulance", body: "• Cardiology\n• Orthopaedics\n• Paediatrics\n• Cashless insurance" },
      { kicker: "Full body checkup", headline: "Know Your Numbers", sub: "60+ tests with home sample collection", badge: "₹999 only", cta: "Book Test" },
      { kicker: "Dental care", headline: "Smile With Confidence", sub: "Painless treatment · EMI available", cta: "Book Appointment" },
    ],
    hi: { kicker: "निःशुल्क स्वास्थ्य शिविर", headline: "आपकी सेहत, हमारी ज़िम्मेदारी", sub: "BP · शुगर · ECG जाँच", badge: "निःशुल्क", cta: "रजिस्टर करें" } },
  { slug: "education", name: "Education", nameHi: "शिक्षा", icon: "ph:graduation-cap-fill", color: "#FFD447", palettes: ["sunrise", "indigoCoral", "mintFresh"],
    copy: [
      { kicker: "Admissions open", headline: "Admissions Open 2027–28", sub: "Nursery to Class XII · CBSE", cta: "Apply Now", badge: "Limited seats" },
      { kicker: "Smart classrooms", headline: "Learning That Inspires", sub: "Activity-based curriculum", body: "• Experienced faculty\n• Sports & arts\n• Safe transport", cta: "Visit Campus" },
      { kicker: "Results", headline: "Congratulations Toppers!", sub: "100% pass result this year", cta: "Join Us" },
      { kicker: "Summer camp", headline: "Fun Summer Camp", sub: "Art · Dance · Coding · Robotics", badge: "Early bird ₹1,499", cta: "Register" },
    ],
    hi: { kicker: "प्रवेश प्रारंभ", headline: "प्रवेश प्रारंभ 2027–28", sub: "नर्सरी से कक्षा 12 तक", badge: "सीमित सीटें", cta: "आवेदन करें" } },
  { slug: "coaching", name: "Coaching Institutes", nameHi: "कोचिंग संस्थान", icon: "ph:books-fill", color: "#FF9F43", palettes: ["indigoCoral", "charcoal", "sunrise"],
    copy: [
      { kicker: "New batch starts", headline: "Crack JEE & NEET", sub: "Expert faculty · Weekly tests", badge: "Scholarship up to 90%", cta: "Free Demo" },
      { kicker: "Spoken English", headline: "Speak English Fluently", sub: "60-day confidence program", cta: "Join Today", body: "• Daily practice sessions\n• Interview preparation\n• Certificate on completion" },
      { kicker: "Government exams", headline: "SSC · Banking · Railways", sub: "Complete course + test series", badge: "₹4,999", cta: "Enroll" },
      { kicker: "Our toppers", headline: "Results Speak", sub: "150+ selections this year", cta: "Call Now" },
    ],
    hi: { kicker: "नया बैच शुरू", headline: "JEE और NEET की तैयारी", sub: "अनुभवी शिक्षक · साप्ताहिक टेस्ट", badge: "90% तक स्कॉलरशिप", cta: "फ्री डेमो" } },
  { slug: "jewellery", name: "Jewellery", nameHi: "ज्वेलरी", icon: "ph:diamond-fill", color: "#C9A24A", palettes: ["gold", "royal", "blush"],
    copy: [
      { kicker: "Wedding collection", headline: "Timeless Gold", sub: "Hallmarked 22K jewellery", badge: "0% making charges", cta: "Visit Store" },
      { kicker: "Diamond festival", headline: "Sparkle Every Day", sub: "Certified diamonds from ₹9,999", cta: "Explore" },
      { kicker: "Akshaya offer", headline: "Gold Rate Protection", sub: "Book today at today's rate", badge: "Save more", cta: "Book Now" },
      { kicker: "Silver gifts", headline: "Gifts That Shine", sub: "Coins · Idols · Anklets", cta: "Shop Now" },
    ],
    hi: { kicker: "शादी कलेक्शन", headline: "सोने की चमक", sub: "हॉलमार्क 22 कैरेट ज्वेलरी", badge: "मेकिंग चार्ज 0%", cta: "शोरूम आएँ" } },
  { slug: "fashion", name: "Fashion", nameHi: "फैशन", icon: "ph:t-shirt-fill", color: "#FF3D8B", palettes: ["blush", "holi", "charcoal"],
    copy: [
      { kicker: "End of season", headline: "Mega Fashion Sale", sub: "Kurtis · Sarees · Western wear", badge: "Up to 60% OFF", cta: "Shop Now" },
      { kicker: "New arrivals", headline: "Fresh Festive Looks", sub: "Handpicked ethnic collection", cta: "Explore" },
      { kicker: "Men's wear", headline: "Dress to Impress", sub: "Shirts · Blazers · Sherwanis", badge: "Flat 30% OFF", cta: "Visit Store" },
      { kicker: "Kids collection", headline: "Little Style Stars", sub: "Comfortable, colourful, cute", cta: "Shop Kids" },
    ],
    hi: { kicker: "सीज़न सेल", headline: "मेगा फैशन सेल", sub: "कुर्ती · साड़ी · वेस्टर्न वियर", badge: "60% तक छूट", cta: "अभी खरीदें" } },
  { slug: "salon", name: "Salons & Beauty", nameHi: "सैलून और ब्यूटी", icon: "ph:scissors-fill", color: "#C2185B", palettes: ["blush", "royal", "mintFresh"],
    copy: [
      { kicker: "Bridal packages", headline: "Glow on Your Big Day", sub: "HD makeup · Hair · Mehendi", badge: "Book early", cta: "Book Trial" },
      { kicker: "Monday offer", headline: "Pamper Yourself", sub: "Facial + hair spa combo", badge: "₹999 only", cta: "Book Now" },
      { kicker: "Men's grooming", headline: "Sharp. Fresh. You.", sub: "Haircut · Beard · Detan", cta: "Walk In" },
      { kicker: "Skin clinic", headline: "Healthy Skin Starts Here", sub: "Consult our experts", cta: "Book Consult", body: "• Hydra facial\n• Laser hair removal\n• Acne care" },
    ],
    hi: { kicker: "ब्राइडल पैकेज", headline: "शादी के दिन की चमक", sub: "HD मेकअप · हेयर · मेहंदी", badge: "पहले बुक करें", cta: "बुक करें" } },
  { slug: "travel", name: "Travel & Tourism", nameHi: "ट्रैवल और टूरिज़्म", icon: "ph:airplane-tilt-fill", color: "#0A6EBD", palettes: ["ocean", "sunrise", "mintFresh"],
    copy: [
      { kicker: "Holiday deals", headline: "Explore Incredible India", sub: "Kerala · Goa · Kashmir · Rajasthan", badge: "From ₹9,999", cta: "Plan Trip" },
      { kicker: "Char Dham Yatra", headline: "A Sacred Journey", sub: "All-inclusive guided packages", cta: "Enquire" },
      { kicker: "International", headline: "Dubai Getaway", sub: "4N/5D with flights & visa", badge: "₹49,999", cta: "Book Now" },
      { kicker: "Visa & tickets", headline: "Travel Made Easy", sub: "Flights · Hotels · Visa assistance", cta: "Call Us" },
    ],
    hi: { kicker: "छुट्टियों के ऑफ़र", headline: "अतुल्य भारत घूमें", sub: "केरल · गोवा · कश्मीर · राजस्थान", badge: "₹9,999 से", cta: "ट्रिप प्लान करें" } },
  { slug: "retail", name: "Retail Shops", nameHi: "रिटेल दुकानें", icon: "ph:storefront-fill", color: "#0F7B5C", palettes: ["mintFresh", "sunrise", "indigoCoral"],
    copy: [
      { kicker: "Grand opening", headline: "Now Open Near You", sub: "Groceries · Daily needs · Home care", badge: "Opening offers", cta: "Visit Today" },
      { kicker: "Monthly ration", headline: "Save on Every Bill", sub: "Free home delivery above ₹999", badge: "Extra 10% OFF", cta: "Order on WhatsApp" },
      { kicker: "Electronics", headline: "Upgrade Your Home", sub: "TVs · ACs · Appliances on EMI", badge: "No-cost EMI", cta: "Visit Store" },
      { kicker: "Stationery", headline: "Back to School", sub: "Books, bags & more", cta: "Shop Now" },
    ],
    hi: { kicker: "शुभ उद्घाटन", headline: "अब आपके पास", sub: "किराना · रोज़मर्रा की ज़रूरतें", badge: "उद्घाटन ऑफ़र", cta: "आज ही आएँ" } },
  { slug: "automobile", name: "Automobile", nameHi: "ऑटोमोबाइल", icon: "ph:car-profile-fill", color: "#171923", palettes: ["charcoal", "ocean", "indigoCoral"],
    copy: [
      { kicker: "Festive bonanza", headline: "Drive Home Your Dream Car", sub: "Easy finance · Exchange bonus", badge: "Benefits up to ₹75,000", cta: "Test Drive" },
      { kicker: "Service camp", headline: "Free Car Check-up", sub: "40-point inspection", badge: "Free", cta: "Book Slot" },
      { kicker: "Two-wheelers", headline: "Ride the Future", sub: "Electric scooters now available", cta: "Book Test Ride" },
      { kicker: "Pre-owned", headline: "Certified Used Cars", sub: "Warranty · Easy loans", cta: "Explore" },
    ],
    hi: { kicker: "त्योहारी ऑफ़र", headline: "अपने सपनों की कार घर लाएँ", sub: "आसान फ़ाइनेंस · एक्सचेंज बोनस", badge: "₹75,000 तक लाभ", cta: "टेस्ट ड्राइव" } },
  { slug: "fitness", name: "Fitness & Gyms", nameHi: "फिटनेस और जिम", icon: "ph:barbell-fill", color: "#FF665A", palettes: ["charcoal", "indigoCoral", "sunrise"],
    copy: [
      { kicker: "New year, new you", headline: "Get Fit in 90 Days", sub: "Personal training · Diet plans", badge: "Join @ ₹999/mo", cta: "Free Trial" },
      { kicker: "Yoga classes", headline: "Find Your Balance", sub: "Morning & evening batches", cta: "Join Now" },
      { kicker: "Zumba & dance", headline: "Burn It Up!", sub: "High-energy group classes", badge: "First class free", cta: "Book" },
      { kicker: "Transformation", headline: "Real People. Real Results.", sub: "Lost 12 kg in 12 weeks", cta: "Start Today" },
    ],
    hi: { kicker: "नया साल, नई शुरुआत", headline: "90 दिनों में फिट", sub: "पर्सनल ट्रेनिंग · डाइट प्लान", badge: "₹999/माह", cta: "फ्री ट्रायल" } },
  { slug: "finance", name: "Finance", nameHi: "फ़ाइनेंस", icon: "ph:bank-fill", color: "#0F7B5C", palettes: ["forest", "indigoCoral", "ocean"],
    copy: [
      { kicker: "Tax season", headline: "File Your ITR Today", sub: "Expert CA assistance", badge: "From ₹499", cta: "Call Now" },
      { kicker: "Loans", headline: "Instant Personal Loans", sub: "Minimal documents · Quick approval", cta: "Apply" },
      { kicker: "Insurance", headline: "Protect What Matters", sub: "Life · Health · Motor insurance", cta: "Get Quote" },
      { kicker: "Mutual funds", headline: "Start a SIP from ₹500", sub: "Mutual fund investments are subject to market risks", cta: "Talk to Advisor" },
    ],
    hi: { kicker: "टैक्स सीज़न", headline: "आज ही ITR फ़ाइल करें", sub: "अनुभवी CA की सहायता", badge: "₹499 से", cta: "कॉल करें" } },
  { slug: "it-technology", name: "IT & Technology", nameHi: "आईटी और टेक्नोलॉजी", icon: "ph:cpu-fill", color: "#3328A5", palettes: ["indigoCoral", "charcoal", "ocean"],
    copy: [
      { kicker: "Digital growth", headline: "Websites That Sell", sub: "Design · Development · SEO", badge: "From ₹14,999", cta: "Get Quote" },
      { kicker: "We're hiring", headline: "Join Our Tech Team", sub: "React · Node · DevOps roles", cta: "Apply Now", body: "• Hybrid work\n• Health insurance\n• Learning budget" },
      { kicker: "Cloud & security", headline: "Scale Without Worry", sub: "Managed cloud for growing businesses", cta: "Book Demo" },
      { kicker: "Computer repair", headline: "Laptop Problems? Fixed.", sub: "Same-day service · Doorstep pickup", cta: "Call Now" },
    ],
    hi: { kicker: "डिजिटल ग्रोथ", headline: "वेबसाइट जो बिक्री बढ़ाए", sub: "डिज़ाइन · डेवलपमेंट · SEO", badge: "₹14,999 से", cta: "कोटेशन लें" } },
  { slug: "hotels", name: "Hotels", nameHi: "होटल", icon: "ph:bed-fill", color: "#E8B04B", palettes: ["royal", "gold", "ocean"],
    copy: [
      { kicker: "Staycation", headline: "Escape the Everyday", sub: "Pool · Spa · Fine dining", badge: "Save 25%", cta: "Book Stay" },
      { kicker: "Weddings", headline: "Celebrate in Grandeur", sub: "Banquets for 50–1000 guests", cta: "Enquire" },
      { kicker: "Business travel", headline: "Comfort Near the Airport", sub: "Free Wi-Fi · Breakfast · Shuttle", cta: "Reserve" },
      { kicker: "Sunday brunch", headline: "Brunch Like Royalty", sub: "Live counters & music", badge: "₹1,299 ++", cta: "Reserve Table" },
    ],
    hi: { kicker: "छुट्टियों का ठिकाना", headline: "शाही आराम", sub: "पूल · स्पा · बेहतरीन भोजन", badge: "25% बचत", cta: "बुक करें" } },
  { slug: "agriculture", name: "Agriculture", nameHi: "कृषि", icon: "ph:plant-fill", color: "#2F5D1E", palettes: ["forest", "mintFresh", "sunrise"],
    copy: [
      { kicker: "Kisan mela", headline: "Better Seeds, Better Harvest", sub: "Certified seeds & fertilisers", badge: "Subsidy available", cta: "Visit Shop" },
      { kicker: "Organic", headline: "Farm Fresh Organic", sub: "Direct from farmers to you", cta: "Order Now" },
      { kicker: "Tractors", headline: "Power for Every Farm", sub: "Easy EMI · Exchange offers", cta: "Book Demo" },
      { kicker: "Drip irrigation", headline: "Save Water, Grow More", sub: "Government-approved systems", cta: "Call Expert" },
    ],
    hi: { kicker: "किसान मेला", headline: "अच्छे बीज, अच्छी फ़सल", sub: "प्रमाणित बीज और खाद", badge: "सब्सिडी उपलब्ध", cta: "दुकान पर आएँ" } },
];

export type FestivalSeed = {
  slug: string;
  name: string;
  nameHi: string;
  type: string;
  date: string;
  tentative?: boolean;
  region?: string;
  motif: MotifKey;
  palette: string;
  en: { kicker: string; headline: string; sub: string };
  hi: { kicker: string; headline: string; sub: string };
  category?: "festival" | "days";
};

const F = (
  slug: string, name: string, nameHi: string, type: string, date: string, motif: MotifKey, palette: string,
  en: [string, string, string], hi: [string, string, string], opts: Partial<FestivalSeed> = {},
): FestivalSeed => ({
  slug, name, nameHi, type, date, motif, palette,
  en: { kicker: en[0], headline: en[1], sub: en[2] },
  hi: { kicker: hi[0], headline: hi[1], sub: hi[2] },
  category: ["NATIONAL", "INTERNATIONAL", "AWARENESS", "ANNIVERSARY"].includes(type) ? "days" : "festival",
  ...opts,
});

export const FESTIVALS: FestivalSeed[] = [
  F("human-rights-day-2026", "Human Rights Day", "मानवाधिकार दिवस", "AWARENESS", "2026-12-10", "heart", "ocean", ["10 December", "Human Rights Day", "Equality, dignity and justice for all"], ["10 दिसंबर", "मानवाधिकार दिवस", "सबके लिए समानता और सम्मान"]),
  F("christmas-2026", "Christmas", "क्रिसमस", "CHRISTIAN", "2026-12-25", "tree", "christmas", ["Season's greetings", "Merry Christmas", "May your home be filled with joy, peace and love"], ["शुभकामनाएँ", "मेरी क्रिसमस", "आपका घर खुशियों और प्रेम से भर जाए"]),
  F("new-year-eve-2026", "New Year's Eve", "नववर्ष की पूर्व संध्या", "INTERNATIONAL", "2026-12-31", "confetti", "charcoal", ["Countdown to 2027", "Let's Celebrate!", "Thank you for an amazing 2026"], ["2027 की उलटी गिनती", "जश्न मनाएँ!", "शानदार 2026 के लिए धन्यवाद"]),
  F("new-year-2027", "New Year", "नव वर्ष", "INTERNATIONAL", "2027-01-01", "confetti", "indigoCoral", ["Welcome 2027", "Happy New Year", "New dreams, new goals, new beginnings"], ["स्वागत 2027", "नववर्ष की शुभकामनाएँ", "नए सपने, नए लक्ष्य, नई शुरुआत"]),
  F("national-youth-day-2027", "National Youth Day", "राष्ट्रीय युवा दिवस", "ANNIVERSARY", "2027-01-12", "sun", "saffron", ["Swami Vivekananda Jayanti", "National Youth Day", "Arise, awake and stop not till the goal is reached"], ["स्वामी विवेकानंद जयंती", "राष्ट्रीय युवा दिवस", "उठो, जागो और लक्ष्य प्राप्ति तक मत रुको"]),
  F("lohri-2027", "Lohri", "लोहड़ी", "REGIONAL", "2027-01-13", "sun", "saffron", ["Warm wishes", "Happy Lohri", "May the bonfire bring warmth and prosperity"], ["लख-लख बधाइयाँ", "लोहड़ी की बधाई", "अलाव की गर्माहट आपके जीवन में खुशहाली लाए"], { region: "Punjab" }),
  F("makar-sankranti-2027", "Makar Sankranti", "मकर संक्रांति", "HINDU", "2027-01-14", "kite", "sunrise", ["Til gul ghya, god god bola", "Happy Makar Sankranti", "May your life soar high like a kite"], ["तिल गुड़ घ्या, गोड गोड बोला", "मकर संक्रांति की शुभकामनाएँ", "आपकी खुशियाँ पतंग की तरह ऊँची उड़ें"]),
  F("pongal-2027", "Pongal", "पोंगल", "REGIONAL", "2027-01-15", "wheat", "sunrise", ["Harvest festival", "Happy Pongal", "May the harvest bring abundance to your home"], ["फ़सल का पर्व", "पोंगल की शुभकामनाएँ", "नई फ़सल आपके घर समृद्धि लाए"], { region: "Tamil Nadu", tentative: true }),
  F("netaji-jayanti-2027", "Netaji Subhas Chandra Bose Jayanti", "नेताजी सुभाष चंद्र बोस जयंती", "ANNIVERSARY", "2027-01-23", "tiranga", "tricolor", ["Parakram Diwas", "Remembering Netaji", "Tribute to a fearless freedom fighter"], ["पराक्रम दिवस", "नेताजी को नमन", "महान स्वतंत्रता सेनानी को श्रद्धांजलि"]),
  F("republic-day-2027", "Republic Day", "गणतंत्र दिवस", "NATIONAL", "2027-01-26", "tiranga", "tricolor", ["26 January", "Happy Republic Day", "Proud to be Indian. Jai Hind!"], ["26 जनवरी", "गणतंत्र दिवस की शुभकामनाएँ", "भारतीय होने पर गर्व है। जय हिन्द!"]),
  F("ramadan-2027", "Ramadan Begins", "रमज़ान", "MUSLIM", "2027-02-08", "lamp", "eid", ["Ramadan Kareem", "Ramadan Mubarak", "Wishing you a blessed month of peace and reflection"], ["रमज़ान करीम", "रमज़ान मुबारक", "यह पाक महीना आपके लिए बरकत लाए"], { tentative: true }),
  F("vasant-panchami-2027", "Vasant Panchami", "वसंत पंचमी", "HINDU", "2027-02-11", "lotus", "sunrise", ["Saraswati Puja", "Happy Vasant Panchami", "May Maa Saraswati bless you with wisdom"], ["सरस्वती पूजा", "वसंत पंचमी की शुभकामनाएँ", "माँ सरस्वती आपको ज्ञान का आशीर्वाद दें"], { tentative: true }),
  F("valentines-day-2027", "Valentine's Day", "वैलेंटाइन डे", "INTERNATIONAL", "2027-02-14", "heart", "blush", ["14 February", "Happy Valentine's Day", "Celebrate love with something special"], ["14 फ़रवरी", "हैप्पी वैलेंटाइन डे", "प्यार का जश्न मनाएँ"]),
  F("maha-shivaratri-2027", "Maha Shivaratri", "महाशिवरात्रि", "HINDU", "2027-03-06", "moon", "royal", ["Har Har Mahadev", "Happy Maha Shivaratri", "May Lord Shiva bless you with strength and peace"], ["हर हर महादेव", "महाशिवरात्रि की शुभकामनाएँ", "भोलेनाथ आपको शक्ति और शांति प्रदान करें"], { tentative: true }),
  F("womens-day-2027", "International Women's Day", "अंतरराष्ट्रीय महिला दिवस", "INTERNATIONAL", "2027-03-08", "lotus", "blush", ["8 March", "Happy Women's Day", "Celebrating the strength and spirit of every woman"], ["8 मार्च", "महिला दिवस की शुभकामनाएँ", "हर महिला की शक्ति को सलाम"]),
  F("eid-ul-fitr-2027", "Eid al-Fitr", "ईद-उल-फ़ित्र", "MUSLIM", "2027-03-10", "moon", "eid", ["Eid Mubarak", "Eid al-Fitr Mubarak", "May Allah bless you with happiness and peace"], ["ईद मुबारक", "ईद-उल-फ़ित्र मुबारक", "अल्लाह आपको खुशियाँ और सुकून दे"], { tentative: true }),
  F("holi-2027", "Holi", "होली", "HINDU", "2027-03-22", "splash", "holi", ["Bura na mano, Holi hai!", "Happy Holi", "May your life be filled with colours of joy"], ["बुरा न मानो होली है!", "होली की हार्दिक शुभकामनाएँ", "आपका जीवन खुशियों के रंगों से भर जाए"]),
  F("good-friday-2027", "Good Friday", "गुड फ्राइडे", "CHRISTIAN", "2027-03-26", "lamp", "royal", ["A day of reflection", "Good Friday", "Remembering the sacrifice and love"], ["चिंतन का दिन", "गुड फ्राइडे", "त्याग और प्रेम का स्मरण"]),
  F("easter-2027", "Easter", "ईस्टर", "CHRISTIAN", "2027-03-28", "sun", "mintFresh", ["He is risen", "Happy Easter", "Wishing you hope, joy and new beginnings"], ["शुभकामनाएँ", "हैप्पी ईस्टर", "आशा, खुशी और नई शुरुआत"]),
  F("gudi-padwa-2027", "Gudi Padwa / Ugadi", "गुड़ी पड़वा / उगादी", "HINDU", "2027-04-07", "mandala", "saffron", ["Hindu New Year", "Happy Gudi Padwa", "May the new year bring success and prosperity"], ["हिंदू नववर्ष", "गुड़ी पड़वा की शुभकामनाएँ", "नववर्ष आपके लिए सफलता और समृद्धि लाए"], { tentative: true, region: "Maharashtra · Karnataka · Andhra Pradesh" }),
  F("world-health-day-2027", "World Health Day", "विश्व स्वास्थ्य दिवस", "AWARENESS", "2027-04-07", "heart", "medical", ["7 April", "World Health Day", "Health is the real wealth"], ["7 अप्रैल", "विश्व स्वास्थ्य दिवस", "स्वास्थ्य ही असली धन है"]),
  F("baisakhi-2027", "Baisakhi", "बैसाखी", "SIKH", "2027-04-14", "wheat", "sikh", ["Harvest & Khalsa Sajna Diwas", "Happy Baisakhi", "May Waheguru bless you with joy and prosperity"], ["खालसा साजना दिवस", "बैसाखी की लख-लख बधाइयाँ", "वाहेगुरु आपको खुशहाली दें"]),
  F("ambedkar-jayanti-2027", "Ambedkar Jayanti", "आंबेडकर जयंती", "ANNIVERSARY", "2027-04-14", "sun", "ocean", ["14 April", "Ambedkar Jayanti", "Tribute to the architect of the Indian Constitution"], ["14 अप्रैल", "आंबेडकर जयंती", "संविधान निर्माता को शत-शत नमन"]),
  F("ram-navami-2027", "Ram Navami", "राम नवमी", "HINDU", "2027-04-15", "sun", "saffron", ["Jai Shri Ram", "Happy Ram Navami", "May Lord Ram bless you with virtue and courage"], ["जय श्री राम", "राम नवमी की शुभकामनाएँ", "प्रभु श्रीराम आपको सद्गुण और साहस दें"], { tentative: true }),
  F("earth-day-2027", "Earth Day", "पृथ्वी दिवस", "AWARENESS", "2027-04-22", "wheat", "forest", ["22 April", "Happy Earth Day", "Protect our planet, it's the only home we have"], ["22 अप्रैल", "पृथ्वी दिवस", "धरती बचाएँ, यही हमारा घर है"]),
  F("labour-day-2027", "Labour Day", "मज़दूर दिवस", "INTERNATIONAL", "2027-05-01", "sun", "indigoCoral", ["1 May", "Happy Labour Day", "Saluting the hands that build the nation"], ["1 मई", "मज़दूर दिवस", "राष्ट्र निर्माताओं को सलाम"]),
  F("mothers-day-2027", "Mother's Day", "मातृ दिवस", "INTERNATIONAL", "2027-05-09", "heart", "blush", ["For the best mom", "Happy Mother's Day", "Thank you for your endless love"], ["माँ के लिए", "मातृ दिवस की शुभकामनाएँ", "आपके असीम प्यार के लिए धन्यवाद"]),
  F("eid-ul-adha-2027", "Eid al-Adha", "ईद-उल-अज़हा", "MUSLIM", "2027-05-17", "moon", "eid", ["Bakrid Mubarak", "Eid al-Adha Mubarak", "May your sacrifices be accepted and prayers answered"], ["बकरीद मुबारक", "ईद-उल-अज़हा मुबारक", "आपकी दुआएँ क़ुबूल हों"], { tentative: true }),
  F("buddha-purnima-2027", "Buddha Purnima", "बुद्ध पूर्णिमा", "BUDDHIST", "2027-05-20", "lotus", "mintFresh", ["Peace & enlightenment", "Happy Buddha Purnima", "May the light of Buddha guide your path"], ["शांति और ज्ञान", "बुद्ध पूर्णिमा की शुभकामनाएँ", "बुद्ध का प्रकाश आपका मार्ग रोशन करे"], { tentative: true }),
  F("environment-day-2027", "World Environment Day", "विश्व पर्यावरण दिवस", "AWARENESS", "2027-06-05", "wheat", "forest", ["5 June", "World Environment Day", "Plant a tree, save the future"], ["5 जून", "विश्व पर्यावरण दिवस", "पेड़ लगाएँ, भविष्य बचाएँ"]),
  F("fathers-day-2027", "Father's Day", "पितृ दिवस", "INTERNATIONAL", "2027-06-20", "heart", "ocean", ["For the best dad", "Happy Father's Day", "My first hero, forever"], ["पापा के लिए", "पितृ दिवस की शुभकामनाएँ", "मेरे पहले हीरो"]),
  F("yoga-day-2027", "International Yoga Day", "अंतरराष्ट्रीय योग दिवस", "INTERNATIONAL", "2027-06-21", "lotus", "mintFresh", ["21 June", "International Yoga Day", "Yoga for harmony and peace"], ["21 जून", "अंतरराष्ट्रीय योग दिवस", "योग अपनाएँ, निरोग रहें"]),
  F("doctors-day-2027", "National Doctors' Day", "राष्ट्रीय चिकित्सक दिवस", "AWARENESS", "2027-07-01", "heart", "medical", ["1 July", "Happy Doctors' Day", "Thank you for healing the world"], ["1 जुलाई", "चिकित्सक दिवस की शुभकामनाएँ", "हमारी सेहत के रक्षकों को धन्यवाद"]),
  F("friendship-day-2027", "Friendship Day", "मित्रता दिवस", "INTERNATIONAL", "2027-08-01", "confetti", "sunrise", ["To my best friends", "Happy Friendship Day", "Friends make life brighter"], ["दोस्तों के नाम", "मित्रता दिवस की शुभकामनाएँ", "दोस्त ज़िंदगी को रोशन करते हैं"]),
  F("independence-day-2027", "Independence Day", "स्वतंत्रता दिवस", "NATIONAL", "2027-08-15", "tiranga", "tricolor", ["15 August", "Happy Independence Day", "Freedom in our minds, faith in our words, pride in our souls"], ["15 अगस्त", "स्वतंत्रता दिवस की शुभकामनाएँ", "आज़ादी का जश्न, तिरंगे की शान"]),
  F("raksha-bandhan-2027", "Raksha Bandhan", "रक्षाबंधन", "HINDU", "2027-08-17", "mandala", "blush", ["A bond of love", "Happy Raksha Bandhan", "Celebrating the beautiful bond of siblings"], ["प्रेम का बंधन", "रक्षाबंधन की शुभकामनाएँ", "भाई-बहन के अटूट प्यार का त्योहार"], { tentative: true }),
  F("janmashtami-2027", "Janmashtami", "जन्माष्टमी", "HINDU", "2027-08-25", "lotus", "royal", ["Jai Shri Krishna", "Happy Janmashtami", "May Lord Krishna fill your life with joy"], ["जय श्री कृष्ण", "जन्माष्टमी की हार्दिक शुभकामनाएँ", "कान्हा आपके जीवन को खुशियों से भर दें"], { tentative: true }),
  F("ganesh-chaturthi-2027", "Ganesh Chaturthi", "गणेश चतुर्थी", "HINDU", "2027-09-04", "lotus", "saffron", ["Ganpati Bappa Morya", "Happy Ganesh Chaturthi", "May Bappa remove all obstacles from your life"], ["गणपति बप्पा मोरया", "गणेश चतुर्थी की शुभकामनाएँ", "विघ्नहर्ता आपके सभी कष्ट दूर करें"], { tentative: true }),
  F("teachers-day-2027", "Teachers' Day", "शिक्षक दिवस", "NATIONAL", "2027-09-05", "sun", "sunrise", ["5 September", "Happy Teachers' Day", "Thank you for shaping our future"], ["5 सितंबर", "शिक्षक दिवस की शुभकामनाएँ", "हमारा भविष्य गढ़ने के लिए धन्यवाद"]),
  F("navratri-2027", "Navratri", "नवरात्रि", "HINDU", "2027-09-30", "mandala", "holi", ["Nine nights of devotion", "Happy Navratri", "May Maa Durga bless you with power and prosperity"], ["जय माता दी", "नवरात्रि की शुभकामनाएँ", "माँ दुर्गा आपको शक्ति और समृद्धि दें"], { tentative: true }),
  F("gandhi-jayanti-2027", "Gandhi Jayanti", "गांधी जयंती", "NATIONAL", "2027-10-02", "sun", "cream", ["2 October", "Gandhi Jayanti", "Be the change you wish to see in the world"], ["2 अक्टूबर", "गांधी जयंती", "सत्य और अहिंसा के पुजारी को नमन"]),
  F("dussehra-2027", "Dussehra", "दशहरा", "HINDU", "2027-10-09", "sun", "saffron", ["Victory of good over evil", "Happy Dussehra", "May this Vijayadashami bring you success"], ["असत्य पर सत्य की जीत", "दशहरा की शुभकामनाएँ", "विजयादशमी आपके जीवन में सफलता लाए"], { tentative: true }),
  F("dhanteras-2027", "Dhanteras", "धनतेरस", "HINDU", "2027-10-27", "diya", "gold", ["Shubh Dhanteras", "Happy Dhanteras", "May Maa Lakshmi bless you with wealth and health"], ["शुभ धनतेरस", "धनतेरस की शुभकामनाएँ", "माँ लक्ष्मी आपको धन और आरोग्य दें"], { tentative: true }),
  F("diwali-2027", "Diwali", "दीपावली", "HINDU", "2027-10-29", "diya", "diwali", ["Shubh Deepavali", "Happy Diwali", "May the festival of lights bring joy, prosperity and success"], ["शुभ दीपावली", "दीपावली की हार्दिक शुभकामनाएँ", "दीपों का यह पर्व आपके जीवन को रोशन करे"], { tentative: true }),
  F("bhai-dooj-2027", "Bhai Dooj", "भाई दूज", "HINDU", "2027-10-31", "diya", "blush", ["Bond of love", "Happy Bhai Dooj", "Celebrating the precious sibling bond"], ["प्रेम का पर्व", "भाई दूज की शुभकामनाएँ", "भाई-बहन के प्यार का त्योहार"], { tentative: true }),
  F("chhath-puja-2027", "Chhath Puja", "छठ पूजा", "REGIONAL", "2027-11-03", "sun", "saffron", ["Chhathi Maiya ki jai", "Happy Chhath Puja", "May Surya Dev bless you and your family"], ["छठी मैया की जय", "छठ पूजा की शुभकामनाएँ", "सूर्य देव आपके परिवार पर कृपा करें"], { tentative: true, region: "Bihar · Jharkhand · UP" }),
  F("guru-nanak-jayanti-2027", "Guru Nanak Jayanti", "गुरु नानक जयंती", "SIKH", "2027-11-13", "lamp", "sikh", ["Gurpurab", "Happy Guru Nanak Jayanti", "May Guru Nanak Dev Ji's teachings guide us always"], ["गुरपुरब", "गुरु नानक जयंती की बधाई", "गुरु नानक देव जी की शिक्षाएँ हमारा मार्गदर्शन करें"], { tentative: true }),
  F("childrens-day-2027", "Children's Day", "बाल दिवस", "NATIONAL", "2027-11-14", "confetti", "sunrise", ["14 November", "Happy Children's Day", "Every child is a different kind of flower"], ["14 नवंबर", "बाल दिवस की शुभकामनाएँ", "हर बच्चा एक अनमोल फूल है"]),
  F("constitution-day-2027", "Constitution Day", "संविधान दिवस", "NATIONAL", "2027-11-26", "tiranga", "tricolor", ["26 November", "Constitution Day", "Justice, liberty, equality and fraternity"], ["26 नवंबर", "संविधान दिवस", "न्याय, स्वतंत्रता, समानता और बंधुत्व"]),
  F("world-aids-day-2027", "World AIDS Day", "विश्व एड्स दिवस", "AWARENESS", "2027-12-01", "heart", "christmas", ["1 December", "World AIDS Day", "Awareness, care and zero stigma"], ["1 दिसंबर", "विश्व एड्स दिवस", "जागरूकता और देखभाल"]),
  F("christmas-2027", "Christmas", "क्रिसमस", "CHRISTIAN", "2027-12-25", "tree", "christmas", ["Season's greetings", "Merry Christmas", "Wishing you joy, peace and love this season"], ["शुभकामनाएँ", "मेरी क्रिसमस", "आपको खुशियाँ, शांति और प्रेम मिले"]),
];

/** Memberships. Prices are in paise and editable in Admin → Plans. */
export const PLANS = [
  {
    code: "FREE", name: "Free", tagline: "Everything you need to get started", priceMonthlyPaise: 0, priceYearlyPaise: 0, sortOrder: 0,
    features: ["20 welcome credits", "Full editor & all free templates", "Premium and HD with credits", "1 brand kit", "25 saved designs", "Recharge anytime from ₹19"],
    limits: { monthlyCredits: 0, maxDesigns: 25, maxBrandKits: 1, premiumTemplates: false, includedTier: "ESSENTIALS", maxExportScale: 1, pdfExport: true, videoExport: true, aiCreditsMonthly: 5, uploadsMb: 100, teamSeats: 1 },
  },
  {
    code: "LITE", name: "Lite", tagline: "For shops posting every week", priceMonthlyPaise: 9900, priceYearlyPaise: 99900, sortOrder: 1,
    features: ["200 credits every month", "HD (2×) at no extra credits", "2 brand kits", "200 saved designs", "20 AI credits / month"],
    limits: { monthlyCredits: 200, maxDesigns: 200, maxBrandKits: 2, premiumTemplates: false, includedTier: "ESSENTIALS", maxExportScale: 2, pdfExport: true, videoExport: true, aiCreditsMonthly: 20, uploadsMb: 1000, teamSeats: 1 },
  },
  {
    code: "PLUS", name: "Plus", tagline: "For growing businesses", priceMonthlyPaise: 19900, priceYearlyPaise: 199900, sortOrder: 2, highlight: true,
    features: ["500 credits every month", "Premium templates included", "HD up to 4× included", "5 brand kits", "Unlimited designs", "100 AI credits / month"],
    limits: { monthlyCredits: 500, maxDesigns: -1, maxBrandKits: 5, premiumTemplates: true, includedTier: "PREMIUM", maxExportScale: 4, pdfExport: true, videoExport: true, aiCreditsMonthly: 100, uploadsMb: 5000, teamSeats: 1 },
  },
  {
    code: "PRO", name: "Pro", tagline: "For creators and marketers", priceMonthlyPaise: 49900, priceYearlyPaise: 499900, sortOrder: 3,
    features: ["1,500 credits every month", "Premium + Exclusive templates included", "Everything in Plus", "10 brand kits", "300 AI credits / month", "Priority support"],
    limits: { monthlyCredits: 1500, maxDesigns: -1, maxBrandKits: 10, premiumTemplates: true, includedTier: "EXCLUSIVE", maxExportScale: 4, pdfExport: true, videoExport: true, aiCreditsMonthly: 300, uploadsMb: 10000, teamSeats: 1 },
  },
  {
    code: "PREMIUM", name: "Premium", tagline: "For agencies and many brands", priceMonthlyPaise: 99900, priceYearlyPaise: 999900, sortOrder: 4,
    features: ["4,000 credits every month", "All templates incl. Corporate", "Everything in Pro", "25 brand kits for clients", "3 team seats", "1,000 AI credits / month"],
    limits: { monthlyCredits: 4000, maxDesigns: -1, maxBrandKits: 25, premiumTemplates: true, includedTier: "CORPORATE", maxExportScale: 4, pdfExport: true, videoExport: true, aiCreditsMonthly: 1000, uploadsMb: 50000, teamSeats: 3 },
  },
];

/** Older plan codes → their new membership (used once by prisma/memberships.ts). */
export const PLAN_RENAMES: Record<string, string> = { STARTER: "LITE", AGENCY: "PREMIUM" };

/** One-time credit recharges. Editable in Admin → Credit packs. */
export const CREDIT_PACKS = [
  { code: "PACK_25", name: "Mini", credits: 25, pricePaise: 1900, sortOrder: 0 },
  { code: "PACK_75", name: "Small", credits: 75, pricePaise: 4900, sortOrder: 1 },
  { code: "PACK_175", name: "Medium", credits: 175, pricePaise: 9900, sortOrder: 2, highlight: true },
  { code: "PACK_400", name: "Large", credits: 400, pricePaise: 19900, sortOrder: 3 },
];
