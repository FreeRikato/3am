import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: { "server-only": "next/dist/compiled/server-only/empty.js" },
  },
  test: { include: ["checks/**/*.test.ts"] },
});
