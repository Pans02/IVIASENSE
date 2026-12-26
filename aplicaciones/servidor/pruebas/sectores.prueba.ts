// La lista de sectores vive en JavaScript plano (compartido/tipos/sectores.js)
// para que exista en tiempo de ejecucion en Vercel, y sus tipos en
// sectores.d.ts. Esta prueba falla si alguien cambia una sin la otra.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SECTORES_NEGOCIO } from "@iviasense/tipos/sectores";

const aqui = dirname(fileURLToPath(import.meta.url));
const declaracion = readFileSync(
  resolve(aqui, "../../../compartido/tipos/sectores.d.ts"),
  "utf8",
);

describe("lista de sectores compartida", () => {
  it("el .js y el .d.ts tienen exactamente los mismos sectores", () => {
    const enDeclaracion = [...declaracion.matchAll(/^\s*"([^"]+)",?$/gm)].map((m) => m[1]);
    expect(enDeclaracion).toEqual([...SECTORES_NEGOCIO]);
  });

  it("no se puede modificar en tiempo de ejecucion", () => {
    expect(Object.isFrozen(SECTORES_NEGOCIO)).toBe(true);
  });
});
