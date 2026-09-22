// Pruebas de las rutas de importaciones que no dependen de la base de datos.

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";
import { leerTabla, tipoDe } from "../codigo/modulos/importaciones/lectura.js";

const app = crearServidor();

describe("rutas de importaciones", () => {
  it("subir sin token responde 401", async () => {
    const r = await request(app).post(
      "/api/negocios/abc/importaciones",
    );
    expect(r.status).toBe(401);
  });

  it("listar sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/importaciones");
    expect(r.status).toBe(401);
  });

  it("eliminar sin token responde 401", async () => {
    const r = await request(app).delete("/api/negocios/abc/importaciones/xyz");
    expect(r.status).toBe(401);
  });
});

describe("lectura de tablas", () => {
  it("lee un CSV con cabecera y filas", () => {
    const csv = "fecha,producto,cantidad\n2025-01-02,Cafe,3\n2025-01-03,Te,5\n";
    const t = leerTabla(Buffer.from(csv, "utf8"));
    expect(t.columnas).toEqual(["fecha", "producto", "cantidad"]);
    expect(t.totalFilas).toBe(2);
    expect(t.filas[0]).toEqual(["2025-01-02", "Cafe", "3"]);
  });

  it("adivina el tipo de los valores", () => {
    expect(tipoDe("")).toBe("vacio");
    expect(tipoDe("123")).toBe("numero");
    expect(tipoDe("12,5")).toBe("numero");
    expect(tipoDe("2025-01-02")).toBe("fecha");
    expect(tipoDe("Cafe molido")).toBe("texto");
  });
});
