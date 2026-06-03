import { defineConfig } from "vite";

// Static single-page app. Vite bundles the browser code (including the
// @netlify/identity client) into ./dist, which Netlify publishes.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
