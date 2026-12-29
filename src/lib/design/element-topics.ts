/**
 * What people mean when they search for an element. Icon and emoji names are plain English ("diya lamp",
 * "party popper"), so Indian festivals, shop words, Hinglish and Hindi are turned into those words here.
 * Used by the editor (built-in elements) and by the server (icons, emoji, stickers).
 */

/** [ words people type , English words that find good results, best first ] */
const RAW: [string, string][] = [
  // festivals
  ["diwali|deepavali|deepawali|dipawali|dhanteras|bhai dooj|दिवाली|दीपावली|दीवाली|धनतेरस|भाई दूज", "diya|diya lamp|fireworks|sparkler|firecracker|rangoli|lantern|confetti|candy|coin"],
  ["diya|deepak|deep|deepam|दीया|दिया|दीपक|दीप", "diya|diya lamp|candle|lamp"],
  ["patakha|patakhe|pataka|cracker|crackers|पटाखा|पटाखे|आतिशबाज़ी|आतिशबाजी", "firecracker|fireworks|sparkler|rocket"],
  ["holi|होली", "splash|colour|palette|balloon|water pistol|party popper|rainbow|rangoli"],
  ["new year|happy new year|naya saal|nav varsh|नया साल|नव वर्ष|नववर्ष", "fireworks|confetti|party popper|sparkles|clinking glasses|calendar|balloon|star|clock"],
  ["lohri|लोहड़ी", "fire|sun|wheat|drum|dancing|corn"],
  ["makar sankranti|sankranti|uttarayan|patang|मकर संक्रांति|संक्रांति|पतंग", "kite|sun|wheat|sugar"],
  ["pongal|baisakhi|vaisakhi|onam|पोंगल|बैसाखी|ओणम", "wheat|harvest|sheaf of rice|sun|pot|flower|rangoli|coconut"],
  ["republic day|independence day|15 august|26 january|tiranga|india|indian|bharat|desh|गणतंत्र दिवस|स्वतंत्रता दिवस|तिरंगा|भारत|देश", "tiranga|flag india|india|salute|military medal|dove|lotus|tiger|peacock"],
  ["netaji|ambedkar|gandhi|constitution day|labour day|नेताजी|गांधी|संविधान दिवस|मज़दूर दिवस", "tiranga|flag india|book|spectacles|dove|worker|balance scale"],
  ["youth day|national youth day|युवा दिवस", "student|person running|rocket|star|trophy"],
  ["ramadan|ramzan|eid|eid mubarak|muharram|रमज़ान|रमजान|ईद", "crescent|crescent moon|mosque|lantern|lamp|dates|star|palms up together"],
  ["vasant panchami|saraswati|वसंत पंचमी|सरस्वती", "lotus|book|sunflower|musical|swan|graduation cap"],
  ["valentine|valentines day|valentine s day|love|pyar|pyaar|ishq|प्यार|वैलेंटाइन|मोहब्बत|इश्क़", "heart|red heart|rose|kiss|love letter|bouquet|ring|couple with heart|two hearts"],
  ["shivratri|maha shivaratri|shivaratri|shiv|shiva|mahadev|महाशिवरात्रि|शिव|महादेव", "trident|om|crescent moon|hindu temple|snake|bell"],
  ["women s day|womens day|mahila|महिला दिवस|महिला|नारी", "woman|flower|tulip|heart|crown|bouquet"],
  ["good friday|easter|गुड फ्राइडे|ईस्टर", "cross|church|egg|rabbit|dove|candle|flower"],
  ["ram navami|ram|hanuman|dussehra|dasara|vijayadashami|राम|राम नवमी|हनुमान|दशहरा", "bow and arrow|sun|hindu temple|fire|om|lamp|diya"],
  ["gudi padwa|ugadi|गुड़ी पड़वा|उगादी", "flag|flower|rangoli|mango|pot|sun"],
  ["earth day|environment|paryavaran|पृथ्वी दिवस|पर्यावरण", "globe|earth|seedling|tree|leaf|recycle|wind turbine|sun"],
  ["mother s day|mothers day|maa|mummy|माँ|मां|मातृ दिवस", "heart|bouquet|woman|gift|rose"],
  ["father s day|fathers day|papa|pitaji|पापा|पिता|पितृ दिवस", "man|necktie|heart|gift|trophy|beard"],
  ["buddha purnima|buddha|बुद्ध पूर्णिमा|बुद्ध", "lotus|full moon|person in lotus position|dharma wheel|candle"],
  ["yoga|yog|yoga day|योग|योग दिवस", "person in lotus position|yoga|lotus|meditation|sun"],
  ["doctor|doctors day|hospital|clinic|dawa|dawai|health|डॉक्टर|अस्पताल|दवा|स्वास्थ्य", "stethoscope|health worker|hospital|pill|syringe|ambulance|first aid|heart pulse"],
  ["friendship|dosti|dost|friend|friends|दोस्ती|दोस्त|मित्रता", "handshake|people hugging|heart|smiling|balloon"],
  ["raksha bandhan|rakhi|bhai|behen|रक्षाबंधन|राखी", "rangoli|mandala|knot|bracelet|gift|candy|flower|diya|heart"],
  ["janmashtami|krishna|kanha|radha|जन्माष्टमी|कृष्ण|राधा", "peacock|feather|flute|pot|cow|lotus|butter"],
  ["ganesh|ganesha|ganpati|ganesh chaturthi|गणेश|गणपति", "elephant|om|hindu temple|hibiscus|coconut|drum|candy|rangoli"],
  ["teachers day|teacher|shikshak|शिक्षक|शिक्षक दिवस", "teacher|book|graduation cap|pencil|apple|blackboard"],
  ["navratri|garba|dandiya|durga|durga puja|puja|pooja|नवरात्रि|गरबा|डांडिया|दुर्गा|पूजा", "dancing|drum|lotus|trident|diya|bell|flower|rangoli|coconut"],
  ["chhath|chhath puja|छठ|छठ पूजा", "sun|sunrise|water|diya|banana|sugar"],
  ["guru nanak|gurpurab|sikh|guru nanak jayanti|गुरु नानक|गुरुपर्व", "khanda|lamp|candle|diya|prayer beads|folded hands"],
  ["children s day|childrens day|kids|bachche|bacche|बच्चे|बाल दिवस", "child|balloon|kite|teddy|lollipop|toy|confetti|school"],
  ["christmas|xmas|santa|merry christmas|क्रिसमस", "christmas tree|santa|snowflake|snowman|gift|bell|reindeer|star|snowfall|tree"],
  ["halloween", "jack o lantern|ghost|bat|spider"],
  // occasions
  ["birthday|happy birthday|janamdin|janmdin|जन्मदिन|बर्थडे", "birthday cake|cake|balloon|party popper|gift|confetti|candle|party"],
  ["wedding|shaadi|shadi|vivah|marriage|engagement|sagai|anniversary|शादी|विवाह|सगाई|सालगिरह", "ring|heart|bouquet|bride|wedding|rose|dancing|drum|church|love letter"],
  ["party|celebration|celebrate|jashn|जश्न|पार्टी", "party popper|confetti|balloon|clinking|dancing|mirror ball|sparkles"],
  ["congratulations|congrats|badhai|mubarak|बधाई|मुबारक", "party popper|trophy|clapping|confetti|bouquet|medal|star"],
  ["namaste|namaskar|pranam|नमस्ते|नमस्कार|प्रणाम", "folded hands|waving hand|person bowing"],
  ["good morning|suprabhat|shubh prabhat|सुप्रभात|शुभ प्रभात", "sun|sunrise|coffee|hot beverage|flower|bird|teacup"],
  ["good night|shubh ratri|शुभ रात्रि", "moon|crescent|star|sleeping|zzz|night"],
  ["thank you|thanks|dhanyavad|shukriya|धन्यवाद|शुक्रिया", "folded hands|heart|bouquet|smiling"],
  // shop words
  ["offer|offers|sale|discount|deal|deals|off|chhoot|sasta|सेल|ऑफ़र|ऑफर|छूट|सस्ता", "sale|discount|percent|tag|offer|ribbon|shopping bags|megaphone|coupon|fire"],
  ["new|naya|nayi|launch|नया|नई", "new|seal|rocket|sparkles|star|badge"],
  ["free|muft|मुफ़्त|मुफ्त", "free|gift|tag|ticket"],
  ["price|rate|kimat|daam|rupee|rupees|money|paisa|paise|कीमत|दाम|रुपये|रुपया|पैसा|पैसे", "price tag|rupee|money bag|coin|banknote|currency rupee|wallet|cash"],
  ["shop|store|dukan|dukaan|market|bazaar|bazar|दुकान|बाज़ार|बाजार", "shop|store|storefront|shopping bags|shopping cart|convenience store|basket"],
  ["shopping|kharidari|खरीदारी|शॉपिंग", "shopping bags|shopping cart|shop|credit card|basket"],
  ["delivery|courier|home delivery|डिलीवरी", "delivery|truck|scooter|motor scooter|package|shipped|in transit"],
  ["phone|call|mobile|contact|फ़ोन|फोन|मोबाइल|कॉल", "phone|telephone|mobile phone|call|telephone receiver|whatsapp"],
  ["whatsapp|व्हाट्सएप", "whatsapp|chat|speech bubble|message"],
  ["address|location|pata|map|पता|नक्शा", "map pin|location|round pushpin|map|compass"],
  ["social|social media|instagram|insta|facebook|youtube", "instagram|facebook|youtube|whatsapp|twitter|linkedin|telegram|share"],
  ["website|online|internet|वेबसाइट", "globe|web|link|cursor|laptop"],
  ["email|mail|ईमेल", "envelope|mail|email"],
  ["time|open|timing|samay|समय|घड़ी", "clock|alarm clock|watch|hourglass|open"],
  ["date|calendar|tarikh|तारीख|कैलेंडर", "calendar|event"],
  ["hiring|job|jobs|vacancy|naukri|bharti|नौकरी|भर्ती", "briefcase|megaphone|handshake|office worker|magnifying glass|identity card"],
  ["office|business|work|kaam|ऑफिस|बिज़नेस|काम", "briefcase|office|office building|chart|handshake|laptop"],
  ["best|top|quality|guarantee|badhiya|बढ़िया|बेस्ट", "trophy|medal|badge|seal|check|star|crown|approval|thumbs up"],
  ["gift|uphaar|tohfa|उपहार|तोहफ़ा|तोहफा|गिफ्ट", "gift|wrapped gift|ribbon|present"],
  ["announcement|notice|soochna|सूचना", "megaphone|loudspeaker|bell|speech bubble|pushpin"],
  // food
  ["indian food|food|khana|bhojan|restaurant|hotel|dhaba|खाना|भोजन|रेस्टोरेंट|ढाबा", "curry|plate|fork|fork and knife|cooking|pot|rice|samosa|chef|bread|flatbread"],
  ["thali|roti|naan|biryani|dal|sabzi|थाली|रोटी|बिरयानी|सब्ज़ी", "curry|rice|flatbread|plate|pot|leafy green|carrot"],
  ["mithai|sweet|candy|ladoo|laddu|dessert|मिठाई|लड्डू", "sweets|candy|doughnut|cake|custard|cupcake|ice cream|honey"],
  ["chai|tea|coffee|चाय|कॉफी|कॉफ़ी", "hot beverage|teacup|coffee|teapot|cup"],
  ["fast food|pizza|burger|snack|snacks|नाश्ता", "pizza|hamburger|french fries|hot dog|sandwich|taco"],
  ["fruit|fruits|phal|juice|फल|जूस", "mango|apple|grapes|watermelon|banana|orange|beverage|pineapple"],
  ["vegetable|vegetables|sabji|kirana|grocery|सब्जी|किराना", "carrot|tomato|leafy green|onion|potato|basket|eggplant|corn"],
  ["bakery|cake|केक|बेकरी", "cake|birthday cake|shortcake|cupcake|bread|croissant|cookie"],
  ["milk|doodh|dairy|दूध|डेयरी", "milk|cow|butter|cheese|glass of milk"],
  // people, places, nature
  ["family|parivar|परिवार", "family|people|house|heart"],
  ["man|aadmi|आदमी", "man|person|businessman"],
  ["woman|girl|ladki|aurat|लड़की|औरत", "woman|girl|businesswoman"],
  ["school|college|education|padhai|student|coaching|tuition|स्कूल|कॉलेज|पढ़ाई|शिक्षा|छात्र", "school|graduation cap|book|books|student|pencil|backpack|notebook|microscope"],
  ["home|house|ghar|makan|property|real estate|flat|घर|मकान|प्रॉपर्टी", "house|home|building|key|house with garden|office building"],
  ["temple|mandir|god|bhagwan|मंदिर|भगवान", "hindu temple|temple|om|bell|folded hands|diya"],
  ["mosque|masjid|मस्जिद", "mosque|crescent|kaaba"],
  ["car|gaadi|gadi|vehicle|गाड़ी|कार", "car|automobile|racing car|taxi|key|steering"],
  ["bike|scooter|motorcycle|बाइक|स्कूटर", "motor scooter|motorcycle|bicycle|helmet"],
  ["travel|trip|tour|yatra|safar|ghumna|यात्रा|सफ़र|सफर|घूमना", "airplane|luggage|suitcase|beach|mountain|train|globe|camera|compass"],
  ["gym|fitness|kasrat|जिम|फिटनेस|कसरत", "flexed biceps|barbell|dumbbell|person lifting weights|running|heart pulse"],
  ["beauty|makeup|salon|parlour|parlor|ब्यूटी|मेकअप|सैलून|पार्लर", "lipstick|nail polish|haircut|scissors|mirror|comb|perfume|person getting haircut"],
  ["fashion|clothes|kapde|saree|sari|dress|कपड़े|साड़ी|फैशन", "dress|sari|t shirt|shirt|handbag|high heeled shoe|necktie|jeans"],
  ["jewellery|jewelry|gold|sona|gehne|ज्वेलरी|सोना|गहने", "ring|gem|gem stone|diamond|crown|necklace|prayer beads"],
  ["farm|farmer|kisan|kheti|agriculture|किसान|खेती|कृषि", "farmer|tractor|sheaf of rice|wheat|seedling|cow|plant"],
  ["cricket|khel|sports|sport|game|क्रिकेट|खेल", "cricket|cricket game|soccer ball|trophy|medal|badminton|basketball"],
  ["music|sangeet|gaana|song|संगीत|गाना", "musical note|music|guitar|microphone|headphone|drum|violin"],
  ["photo|camera|photography|फोटो|कैमरा", "camera|picture|video camera|film"],
  ["flower|flowers|phool|floral|फूल|पुष्प", "flower|lotus|rose|hibiscus|sunflower|tulip|cherry blossom|bouquet|petals|blossom"],
  ["tree|ped|plant|nature|पेड़|पौधा|प्रकृति", "tree|leaf|seedling|palm tree|herb|potted plant|evergreen"],
  ["sun|suraj|surya|summer|garmi|सूरज|सूर्य|गर्मी", "sun|sun with face|sunglasses|sunrise|beach|ice cream"],
  ["moon|chand|chaand|चाँद|चांद", "moon|crescent|full moon|crescent moon"],
  ["star|stars|sitara|tara|taare|तारा|तारे|सितारा", "star|sparkles|glowing star|twinkle|shooting star"],
  ["rain|barish|monsoon|baarish|बारिश|मानसून", "rain|umbrella|cloud|droplet|rainbow|lightning"],
  ["winter|sardi|thand|snow|सर्दी|ठंड", "snowflake|snowfall|snowman|scarf|coat|mountain snow"],
  ["animal|janwar|जानवर", "elephant|tiger|lion|dog|cat|cow|horse|rabbit"],
  ["bird|chidiya|पक्षी|चिड़िया", "bird|peacock|parrot|dove|owl|feather"],
  ["fire|aag|hot|trending|आग", "fire|flame|firecracker"],
  ["heart|dil|दिल", "heart|red heart|hearts|heartbeat|two hearts|sparkling heart"],
  ["smile|smiley|khush|happy|haste|मुस्कान|ख़ुश|खुश|स्माइली", "smiling|grinning|laughing|partying face|smile|hugging"],
  ["sad|dukhi|rona|दुखी|रोना", "crying|sad|pensive|broken heart"],
  // design words
  ["arrow|teer|तीर", "arrow|swoosh|pointing right|cursor"],
  ["line|divider|separator|border|लाइन|रेखा|बॉर्डर", "line|wave|underline|divider|corner frame|minus"],
  ["circle|gola|round|गोला|गोल", "circle|ring|discount circle|seal|round"],
  ["box|square|rectangle|chaukor|डिब्बा|चौकोर|बॉक्स", "square|rounded|box|package"],
  ["triangle|trikon|त्रिकोण", "triangle"],
  ["frame|photo frame|फ्रेम", "frame|corner frame|picture|framed"],
  ["badge|label|sticker|लेबल|स्टिकर", "seal|ribbon|label|sale burst|badge|tag|medal"],
  ["button|click|order now|book now|बटन", "button|pointing|cursor|bouncing arrow"],
  ["sparkle|sparkles|shine|chamak|glitter|चमक", "sparkles|twinkle|glow|star|glowing star"],
  ["rangoli|mandala|kolam|alpana|रंगोली|मंडल", "rangoli|mandala|flower|lotus|diya"],
  ["qr|qr code|upi|scan|payment|pay|scanner|भुगतान|यूपीआई|क्यूआर", "qr|upi|qr code|credit card|wallet|rupee|payments"],
  ["tick|check|correct|yes|sahi|haan|सही|हाँ", "tick|check|check mark|approval|thumbs up|ok"],
  ["cross|wrong|no|galat|नहीं|गलत", "cross mark|prohibited|cancel|close"],
  ["finger|hand|haath|ungli|हाथ|उंगली", "pointing right|hand|backhand index pointing|thumbs up|waving hand|clapping"],
  ["computer|laptop|technology|कंप्यूटर|लैपटॉप", "laptop|computer|desktop|keyboard|robot|gear"],
  ["bank|finance|loan|insurance|बैंक|लोन|बीमा", "bank|money bag|chart|credit card|shield|coin|calculator"],
  ["growth|profit|business growth|tarakki|तरक्की|मुनाफ़ा", "chart increasing|growth|rocket|money bag|bullish|trending up"],
  ["speech|talk|bubble|baat|बात", "speech bubble|speech balloon|chat|megaphone"],
];

type Topic = { words: string[]; find: string[] };
export const TOPICS: Topic[] = RAW.map(([w, f]) => ({ words: w.split("|"), find: f.split("|") }));

/** lower case, no punctuation, single spaces (Hindi letters and vowel signs stay) */
export const cleanQuery = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

const FILLER = new Set(["the", "a", "an", "of", "for", "and", "with", "ka", "ki", "ke", "का", "की", "के", "icon", "icons", "emoji", "image", "images", "png", "photo of"]);

/** What to look for, best first: the words as typed, then what they stand for. */
export function searchTerms(query: string): string[] {
  const q = cleanQuery(query);
  if (!q) return [];
  const own = q.split(" ").filter((w) => !FILLER.has(w)).join(" ") || q;
  const out = [own];
  const padded = ` ${own} `;
  // whole words first ("happy diwali offer" is about Diwali and offers), then a word that is still being typed ("diw")
  let topics = TOPICS.filter((t) => t.words.some((w) => padded.includes(` ${w} `)));
  if (!topics.length && own.length >= 3) topics = TOPICS.filter((t) => t.words.some((w) => w.startsWith(own)));
  const lists = topics.slice(0, 4).map((t) => t.find);
  // take turns, so the second topic isn't pushed to the very end
  for (let i = 0; i < 12; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return [...new Set(out)];
}

/** One plain English word or phrase for picture libraries that don't know Hindi or Indian festivals' other names. */
export function englishQuery(query: string): string {
  const q = cleanQuery(query);
  const hit = TOPICS.find((t) => t.words.some((w) => ` ${q} `.includes(` ${w} `)));
  if (!/[^\p{Script=Latin}\p{N} ]/u.test(q)) return q;
  const latin = hit?.words.find((w) => /^[a-z0-9 ]+$/.test(w));
  return latin ?? q;
}

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/**
 * How well a name fits a search phrase: 0 = not at all, 1 = exactly that. Every word of the phrase must be in the
 * name; a word may be unfinished ("umbr"), but then it counts for less.
 */
export function fits(name: string[], phrase: string): number {
  let sum = 0;
  const words = phrase.split(" ");
  for (const raw of words) {
    const w = singular(raw);
    let best = 0;
    for (let i = 0; i < name.length; i++) {
      const n = singular(name[i]);
      const s = n === w ? 1 : w.length >= 2 && n.startsWith(w) ? 0.35 + 0.35 * (w.length / n.length) : 0;
      if (s > best) best = s;
    }
    if (!best) return 0;
    sum += best;
  }
  const extra = Math.max(0, name.length - words.length);
  return (sum / words.length) * (1 / (1 + extra * 0.12));
}
