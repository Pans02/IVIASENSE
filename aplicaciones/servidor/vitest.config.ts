import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Los archivos de prueba de este proyecto terminan en ".prueba.ts".
    include: ["pruebas/**/*.prueba.ts"],
    environment: "node",
  },
});
