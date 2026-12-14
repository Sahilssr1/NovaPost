import Script from "next/script";
import { headers } from "next/headers";
import { isAdminHost } from "@/lib/admin-host";

/** Google Analytics 4, on when GA_MEASUREMENT_ID (e.g. G-ABC123XYZ) is set. Not loaded on the admin site. */
export async function Analytics() {
  const id = process.env.GA_MEASUREMENT_ID?.trim();
  if (!id || !/^G-[A-Z0-9]{4,20}$/.test(id)) return null;
  const h = await headers();
  if (isAdminHost(h.get("x-forwarded-host") ?? h.get("host"))) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true});`}
      </Script>
    </>
  );
}
