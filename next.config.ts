import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist", "tesseract.js"],
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
  images: {
    unoptimized: true,
    localPatterns: [{ pathname: "/product-images" }],
  },
};

export default nextConfig;
