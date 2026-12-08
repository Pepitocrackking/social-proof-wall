import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Solo para la imagen Docker (NEXT_OUTPUT=standalone); Vercel usa su propio empaquetado.
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone" as const, outputFileTracingRoot: path.join(__dirname, "..", "..") }
    : {}),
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
