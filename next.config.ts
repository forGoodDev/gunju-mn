import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: root,
  turbopack: { root },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.zochil.shop", pathname: "/*", search: "" }],
    deviceSizes: [360, 480, 640, 768, 1024, 1440],
    formats: ["image/webp"],
    qualities: [75, 90],
  },
};

export default config;
