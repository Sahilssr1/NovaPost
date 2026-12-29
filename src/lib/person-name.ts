/**
 * Names people type for themselves. Our emails start with the name ("Welcome, Priya"), so a name must never be a web
 * address: someone could sign up with another person's email and make us send them a link of their choice.
 */
const ENDINGS = "com|in|net|org|co|io|me|ly|gg|ai|app|dev|xyz|info|biz|shop|store|online|site|website|link|top|club|live|life|world|fun|pro|page|cc|tv|to|us|uk|ru|cn|tk|ml|ga|cf|gq|vip|win|bid|click|buzz|icu|space|tech|cloud|email|gov|edu|bank|loan|pw|ws|su";
const LINK = new RegExp(`//|\\bwww\\.|[\\p{L}\\p{N}-]{2,}\\.(?:${ENDINGS})(?![\\p{L}\\p{N}])|\\b[a-z0-9]\\.(?:co|me|ly|gd|cc|io)/`, "iu");

/** "Dr.Sahil", "S.K.Rao" and "M/s Verma" are fine; "free-gift.com" and "https://…" are not. */
export const hasLink = (s: string) => LINK.test(s.normalize("NFKC").replace(/[\u3002\uff61]/g, "."));

export const NO_LINK_MESSAGE = "Enter a name without a web address";

/** A name that comes from elsewhere (Google) can't be asked again, so it is replaced when it holds a link. */
export const cleanName = (name: string, fallback: string) => [name, fallback].map((s) => s.trim()).find((s) => s && !hasLink(s))?.slice(0, 80) ?? "Kalavix user";

/** The first word for "Hi …" in an email. */
export function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return first && !hasLink(name) ? first.slice(0, 40) : "there";
}
