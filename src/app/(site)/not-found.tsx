import { NotFoundView } from "@/components/NotFoundView";

export const metadata = { title: "Page not found" };

/** Unknown pages on the site keep the normal header and footer. */
export default function SiteNotFound() {
  return <NotFoundView />;
}
