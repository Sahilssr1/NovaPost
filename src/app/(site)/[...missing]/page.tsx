import { notFound } from "next/navigation";

/** Any address that isn't a page: show the site's own "page not found" (with header and footer). */
export default function Missing() {
  notFound();
}
