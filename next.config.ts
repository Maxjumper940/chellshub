import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    serverActions: {
      // Vercel Hobby rejects request bodies over 4.5 MB. Photos are resized on the phone first.
      bodySizeLimit: "4mb",
    },
  },
  outputFileTracingIncludes: {
    "/": ["./seed/**/*"],
    "/shop": ["./seed/**/*"],
    "/cart": ["./seed/**/*"],
    "/admin": ["./seed/**/*"],
    "/admin/products": ["./seed/**/*"],
    "/admin/categories": ["./seed/**/*"],
    "/admin/orders": ["./seed/**/*"],
    "/admin/helpers": ["./seed/**/*"],
    "/admin/import": ["./seed/**/*"],
    "/admin/settings": ["./seed/**/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
