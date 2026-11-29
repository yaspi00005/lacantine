import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Le build est copié dans api/public : une seule origine en production (cPanel).
export default defineConfig({
  plugins: [react()],
  build: { outDir: "../api/public", emptyOutDir: false, assetsDir: "assets" },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/sanctum": "http://127.0.0.1:8000",
    },
  },
});
