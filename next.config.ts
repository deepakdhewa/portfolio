import type { NextConfig } from "next";

// The build is a fully static site in ./out, which is what Cloudflare Pages serves.
const nextConfig: NextConfig = {
  output: "export",
  devIndicators: false, // the dev badge would cover the phone tab bar
};

export default nextConfig;
