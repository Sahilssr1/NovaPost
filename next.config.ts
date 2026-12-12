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
  // Files users upload after the build aren't known to the static file server,
  // so anything missing under /uploads is served by /api/files instead.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/uploads/:path*", destination: "/api/files/:path*" }] };
  },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  // konva's node build pulls in "canvas"; we only ever render it in the browser
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: "commonjs canvas" }];
    return config;
  },
};

export default nextConfig;
