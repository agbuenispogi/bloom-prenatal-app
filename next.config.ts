import type { NextConfig } from "next";

// cacheComponents stays off: every screen shows live, per-household data built per request.
// staleTimes.dynamic: a tab visited in the last 30 s is shown again from the phone's memory instead of
// waiting for the server. Logging something (server actions call revalidatePath) clears that memory.
const nextConfig: NextConfig = {
  experimental: {
    staleTimes: { dynamic: 30 },
  },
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
