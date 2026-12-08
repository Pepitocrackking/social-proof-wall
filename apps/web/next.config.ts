import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // logo (2 MB) + overhead multipart
    serverActions: { bodySizeLimit: "3mb" },
  },
  turbopack: {
    // raíz del monorepo (donde vive pnpm-workspace.yaml)
    root: path.join(__dirname, "..", ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
