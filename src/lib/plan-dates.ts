/** Adds one paid month or year. Used when a payment arrives and to show the new end date before paying. */
export function addInterval(from: Date | string, interval: string) {
  const d = new Date(from);
  if (interval === "YEARLY") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

/** Takes one paid month or year off again (a refund). */
export function subtractInterval(from: Date | string, interval: string) {
  const d = new Date(from);
  if (interval === "YEARLY") d.setFullYear(d.getFullYear() - 1);
  else d.setMonth(d.getMonth() - 1);
  return d;
}
