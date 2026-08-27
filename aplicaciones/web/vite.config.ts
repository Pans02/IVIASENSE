import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    port: 5173,
    // En desarrollo, las llamadas a /api se reenvian al servidor Node.
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["pruebas/**/*.prueba.{ts,tsx}"],
    setupFiles: ["./pruebas/preparacion.ts"],
  },
});
