export type FormatDef = {
  key: string;
  name: string;
  nameHi: string;
  width: number;
  height: number;
  group: "social" | "print" | "video" | "business";
  icon: string; // lucide icon name
  tint: string; // card colour
  video?: boolean;
};

/** Canonical design formats. Quick-create cards and filters read from here. */
export const FORMATS: FormatDef[] = [
  { key: "instagram-post", name: "Instagram Post", nameHi: "इंस्टाग्राम पोस्ट", width: 1080, height: 1080, group: "social", icon: "Instagram", tint: "#FFE1DE" },
  { key: "instagram-portrait", name: "Instagram Portrait", nameHi: "इंस्टाग्राम पोर्ट्रेट", width: 1080, height: 1350, group: "social", icon: "RectangleVertical", tint: "#FFF3C4" },
  { key: "instagram-story", name: "Instagram Story", nameHi: "इंस्टाग्राम स्टोरी", width: 1080, height: 1920, group: "social", icon: "Smartphone", tint: "#DCD8FF" },
  { key: "facebook-post", name: "Facebook Post", nameHi: "फेसबुक पोस्ट", width: 1200, height: 630, group: "social", icon: "Facebook", tint: "#D6EEFF" },
  { key: "whatsapp-status", name: "WhatsApp Status", nameHi: "व्हाट्सऐप स्टेटस", width: 1080, height: 1920, group: "social", icon: "MessageCircle", tint: "#B9EBD5" },
  { key: "youtube-thumbnail", name: "YouTube Thumbnail", nameHi: "यूट्यूब थंबनेल", width: 1280, height: 720, group: "social", icon: "Youtube", tint: "#FFD9D6" },
  { key: "business-poster", name: "Business Poster", nameHi: "बिज़नेस पोस्टर", width: 1080, height: 1350, group: "business", icon: "Store", tint: "#FFF3C4" },
  { key: "festival-greeting", name: "Festival Greeting", nameHi: "त्योहार शुभकामना", width: 1080, height: 1080, group: "social", icon: "Sparkles", tint: "#FFE1DE" },
  { key: "flyer", name: "Flyer (A4)", nameHi: "फ़्लायर (A4)", width: 2480, height: 3508, group: "print", icon: "FileText", tint: "#E4F6EE" },
  { key: "visiting-card", name: "Visiting Card", nameHi: "विज़िटिंग कार्ड", width: 1050, height: 600, group: "print", icon: "IdCard", tint: "#DCD8FF" },
  { key: "banner", name: "Banner", nameHi: "बैनर", width: 1800, height: 600, group: "print", icon: "PanelTop", tint: "#FFE1DE" },
  { key: "invitation", name: "Invitation", nameHi: "निमंत्रण", width: 1080, height: 1500, group: "print", icon: "Mail", tint: "#FFF3C4" },
  { key: "presentation", name: "Presentation", nameHi: "प्रेज़ेंटेशन", width: 1920, height: 1080, group: "business", icon: "Presentation", tint: "#D6EEFF" },
  { key: "reel", name: "Reel / Short", nameHi: "रील / शॉर्ट", width: 1080, height: 1920, group: "video", icon: "Clapperboard", tint: "#B9EBD5", video: true },
  { key: "video-post", name: "Animated Post", nameHi: "एनिमेटेड पोस्ट", width: 1080, height: 1080, group: "video", icon: "Film", tint: "#DCD8FF", video: true },
];

export const FORMAT_MAP = Object.fromEntries(FORMATS.map((f) => [f.key, f]));

export function getFormat(key: string | null | undefined): FormatDef | undefined {
  return key ? FORMAT_MAP[key] : undefined;
}
