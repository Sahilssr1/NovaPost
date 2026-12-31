import { getLocale } from "@/lib/locale";
import { ProgramTabs } from "@/components/referral/ProgramTabs";

export default async function ReferLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ProgramTabs locale={await getLocale()} />
      {children}
    </>
  );
}
