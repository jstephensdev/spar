import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// Cross-origin isolation, which a multi-threaded Stockfish would need. nginx.conf
// sends the same headers in production.
const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  plugins: [
    react(),
    // Makes Spar installable and keeps it working offline (PWA-01, PWA-02).
    VitePWA({
      // A new version waits, and never reloads a page by itself (PWA-03).
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        name: "Spar",
        short_name: "Spar",
        description: "Chess against an adaptive bot",
        display: "standalone",
        start_url: "/",
        theme_color: "#fff4e0",
        background_color: "#fff4e0",
        icons: ["any", "maskable"].flatMap((purpose) =>
          [192, 512].map((size) => ({
            src: `/icons/icon-${size}.png`,
            sizes: `${size}x${size}`,
            type: "image/png",
            purpose,
          })),
        ),
      },
      workbox: {
        // Everything Spar ships: the app, the engine, the credits and licenses.
        globPatterns: ["**/*.{html,js,css,wasm,txt,svg,png}"],
        // These are pages of their own, not screens of the app.
        navigateFallbackDenylist: [/^\/credits\.html/, /^\/licenses\//],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    // On Windows, Docker doesn't tell Vite when a file is saved, so Vite checks for itself.
    watch: { usePolling: true },
    headers: isolationHeaders,
  },
  test: {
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
