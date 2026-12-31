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

/** The month it is in India, as "YYYY-MM". */
export const indiaMonth = (now: Date | number = Date.now()) => new Date(new Date(now).getTime() + OFFSET).toISOString().slice(0, 7);

/** The moment this month began in India (midnight on the 1st); `add` moves by whole months, 1 = next month. */
export const indiaMonthStart = (add = 0, now: Date | number = Date.now()) => {
  const d = new Date(new Date(now).getTime() + OFFSET);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + add, 1) - OFFSET);
};

/** Formats a date (and time, if asked for) as seen in India. */
export const formatIndia = (d: Date | string | number, options: Intl.DateTimeFormatOptions, locale = "en-IN") =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: INDIA_TZ }).format(new Date(d));

/** The calendar day in India, as "YYYY-MM-DD". */
export const indiaDay = (d: Date | string | number = Date.now()) => new Date(new Date(d).getTime() + OFFSET).toISOString().slice(0, 10);

/** The moment this India day ("YYYY-MM-DD") began. */
export const indiaDayStart = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET);
