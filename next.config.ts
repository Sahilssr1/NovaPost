import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.openverse.org" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "pixabay.com" },
    ],
  },
  // Files users upload after the server starts aren't known to the static file server,
  // so anything missing under /uploads is served by /api/files instead. This must be an
  // "afterFiles" rewrite (checked before dynamic routes): as a "fallback" rewrite, any
  // catch-all page (e.g. a [...slug] 404 page) would answer first and new uploads would 404.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [{ source: "/uploads/:path*", destination: "/api/files/:path*" }], fallback: [] };
  },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  // konva's node build pulls in "canvas"; we only ever render it in the browser
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: "commonjs canvas" }];
    return config;
  },
};

export default nextConfig;
