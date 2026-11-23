import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1"],
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  images: {
    dangerouslyAllowSVG: false,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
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
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
