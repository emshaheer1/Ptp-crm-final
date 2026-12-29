import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  webpack: (config, { dev }) => {
    if (!dev) config.devtool = false;
    return config;
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
    staleTimes: {
      dynamic: 0,
      static: 180,
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/clients/bookkeeping", destination: "/clients", permanent: false },
      { source: "/clients/sales-tax", destination: "/clients", permanent: false },
      { source: "/clients/records", destination: "/clients", permanent: false },
      {
        source: "/clients/:clientId/records",
        destination: "/clients/:clientId",
        permanent: false,
      },
      {
        source: "/clients/:clientId/financials",
        destination: "/clients/:clientId",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
