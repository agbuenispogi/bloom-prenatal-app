import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
    // `npm run test:coverage` fails if the pure blood sugar logic drops below 100%.
    coverage: { thresholds: { "src/lib/glucose/**": { statements: 100, branches: 100, functions: 100, lines: 100 } } },
  },
});
