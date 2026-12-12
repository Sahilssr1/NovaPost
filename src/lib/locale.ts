import "server-only";
import { cookies } from "next/headers";
import { translator, type Locale } from "./i18n";

export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get("np_lang")?.value;
  return c === "hi" ? "hi" : "en";
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: translator(locale) };
}
