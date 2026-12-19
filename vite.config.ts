import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Multi-threaded Stockfish needs cross-origin isolation. nginx.conf sends the
// same headers in production.
const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    headers: isolationHeaders,
  },
  test: {
    // No tests exist yet; remove this once BOARD-01 has one.
    passWithNoTests: true,
    projects: [
      {
        extends: true,
        test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "component",
          environment: "jsdom",
          include: ["tests/unit/**/*.test.tsx"],
          setupFiles: ["tests/setup.ts"],
        },
      },
    ],
  },
});
