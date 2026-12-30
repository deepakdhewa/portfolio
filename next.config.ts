import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds a fully static copy in ./out (for static hosting).
const isExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isExport ? { output: "export", trailingSlash: false } : {}),
};

export default nextConfig;
