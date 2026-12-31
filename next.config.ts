import type { NextConfig } from "next";

/** Same as in src/app/api/files. */
const PICTURE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox";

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
  // Uploaded pictures always go through /api/files, which sends the headers that stop an SVG from running code.
  // This must stay a "beforeFiles" rewrite: otherwise Next's static file server answers first for every file that was
  // there when the server started, without those headers.
  async rewrites() {
    return { beforeFiles: [{ source: "/uploads/:path*", destination: "/api/files/:path*" }], afterFiles: [], fallback: [] };
  },
  // other usual addresses of the policy pages
  async redirects() {
    const to = { "/privacy": ["/privacy-policy"], "/terms": ["/terms-and-conditions", "/terms-of-service"], "/cookie-policy": ["/cookies", "/cookies-policy"], "/refund-policy": ["/refund", "/refunds"] };
    return Object.entries(to).flatMap(([destination, from]) => from.map((source) => ({ source, destination, permanent: true })));
  },
  // Protection the browser adds when we ask for it. No script-src here: Razorpay, Google sign-in and Analytics load their own scripts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Headers set here replace the ones a route sends itself, so this one leaves out the addresses that send pictures
      // with a stricter policy of their own (/api/files, the preview pictures)…
      { source: "/((?!api/|uploads/).*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" }] },
      // …and uploaded pictures always get the strict one: opened on its own, an SVG can't run or load anything.
      { source: "/uploads/:path*", headers: [{ key: "Content-Security-Policy", value: PICTURE_POLICY }] },
    ];
  },
  // used from its own thread (src/lib/password.ts), so it must stay a real package in the server bundle
  serverExternalPackages: ["bcryptjs", "imapflow"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
    // the middleware cuts request bodies at 10 MB by default; the importer sends layers of up to 14 MB
    middlewareClientMaxBodySize: "16mb",
  },
  // konva's node build pulls in "canvas"; we only ever render it in the browser
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: "commonjs canvas" }];
    return config;
  },
};

export default nextConfig;
