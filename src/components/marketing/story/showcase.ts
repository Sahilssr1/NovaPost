/**
 * Photos on the landing story cards (first 6 = the hero fan). Free photos from Pexels
 * (pexels.com/license: free for commercial use, no credit needed), saved in public/landing/.
 */
export const SHOWCASE = [
  { key: "diwali", title: "Diwali Greeting", titleHi: "दिवाली शुभकामना" },
  { key: "jewellery", title: "Jewellery Offer", titleHi: "ज्वेलरी ऑफ़र" },
  { key: "wedding", title: "Wedding Invite", titleHi: "शादी का निमंत्रण" },
  { key: "holi", title: "Holi Greeting", titleHi: "होली शुभकामना" },
  { key: "thali", title: "Restaurant Menu", titleHi: "रेस्टोरेंट मेन्यू" },
  { key: "saree", title: "Boutique Sale", titleHi: "बुटीक सेल" },
  { key: "christmas", title: "Christmas Post", titleHi: "क्रिसमस पोस्ट" },
  { key: "eid", title: "Eid Mubarak", titleHi: "ईद मुबारक" },
  { key: "garba", title: "Garba Night", titleHi: "गरबा नाइट" },
  { key: "newyear", title: "New Year Party", titleHi: "न्यू ईयर पार्टी" },
  { key: "sweets", title: "Sweet Shop Offer", titleHi: "मिठाई ऑफ़र" },
  { key: "rangoli", title: "Festive Wishes", titleHi: "त्योहार की शुभकामना" },
] as const;

export const showcaseSrc = (key: string) => `/landing/${key}.jpg`;
