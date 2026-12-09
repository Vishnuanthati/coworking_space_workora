import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep production verification independent of a running development server.
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  cleanDistDir: !process.env.NEXT_BUILD_DIR,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com", pathname: "/**" }],
  },
  devIndicators: false,
};

export default nextConfig;
