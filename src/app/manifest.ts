import type { MetadataRoute } from "next";

/** Lets phones add Kalavix to the home screen with its own icon and name. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kalavix — festival posts & business designs",
    short_name: "Kalavix",
    description: "Festival wishes, shop offers, invites and WhatsApp status in minutes, in Hindi and English.",
    start_url: "/",
    display: "standalone",
    background_color: "#0C0B14",
    theme_color: "#7955E9",
    icons: [
      { src: "/app-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
