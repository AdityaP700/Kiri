import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files, no server. Do not add cacheComponents or
  // partialPrefetching: the export build fails with them on.
  output: "export",
  experimental: { cpus: 1 },
  turbopack: {
    // This repo sits inside another one, so say where the project starts.
    root: path.resolve("."),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
