/**
 * India time for dates people read. The live server's clock runs in UTC, 5½ hours behind India, so plain
 * `getDate()` / `setHours(0)` / `toLocaleDateString()` on the server show the day before for a festival
 * (stored as midnight in India). Use these helpers instead. Safe on server and client.
 */
export const INDIA_TZ = "Asia/Kolkata";
const DAY = 86_400_000;
const OFFSET = 330 * 60_000;

/** Number of the India day that contains this moment (days since 1970). */
const dayNumber = (d: Date | string | number) => Math.floor((new Date(d).getTime() + OFFSET) / DAY);

/** The moment today began in India (midnight). */
export const indiaToday = (now: Date | number = Date.now()) => new Date(dayNumber(now) * DAY - OFFSET);

/** Whole days from today to this date, by the calendar in India: 0 = today, 1 = tomorrow. */
export const indiaDaysUntil = (d: Date | string | number, now: Date | number = Date.now()) => dayNumber(d) - dayNumber(now);

/** Formats a date (and time, if asked for) as seen in India. */
export const formatIndia = (d: Date | string | number, options: Intl.DateTimeFormatOptions, locale = "en-IN") =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: INDIA_TZ }).format(new Date(d));
