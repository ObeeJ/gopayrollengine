import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The mock e2e run builds into its own folder so it never fights a running dev server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // No server work: built as plain files for Cloudflare. Response headers are in public/_headers.
  output: "export",
  // Plain files have no server to resize photos, so the page must link to them directly.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
