import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// Dentro de Docker, el servidor esta en "http://servidor:4000".
// Fuera de Docker, en "http://localhost:4000".
const servidorUrl = process.env.SERVIDOR_URL ?? "http://localhost:4000";

export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    port: 5173,
    host: true,
    // En Docker sobre Windows hace falta sondear los cambios de archivo.
    watch: process.env.VITE_POLLING ? { usePolling: true } : undefined,
    // En desarrollo, las llamadas a /api se reenvian al servidor Node.
    proxy: {
      "/api": {
        target: servidorUrl,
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
