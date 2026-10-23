// Pruebas de las rutas de importaciones que no dependen de la base de datos.

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";
import { leerTabla, tipoDe } from "../codigo/modulos/importaciones/lectura.js";
import { sugerirTipoImportacion } from "../codigo/modulos/importaciones/importaciones.servicio.js";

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

describe("preseleccion de tipo de importacion (Semana 22)", () => {
  it("sugiere gastos con columnas tipicas de un archivo contable", () => {
    const columnas = ["Fecha", "N Documento", "Descripcion", "Centro de Costo", "Total"];
    expect(sugerirTipoImportacion(columnas)).toBe("gastos");
  });

  it("sugiere ventas por defecto, sin ninguna senal", () => {
    const columnas = ["fecha", "producto", "cantidad", "precio"];
    expect(sugerirTipoImportacion(columnas)).toBe("ventas");
  });

  it("prefiere ventas si hay señales de ambos tipos a la vez", () => {
    // "Proveedor" (gasto) + "Cliente" (venta) a la vez: ante la duda, no
    // cambiar el default es mas seguro que adivinar con contradicciones.
    const columnas = ["Fecha", "Cliente", "Proveedor", "Total"];
    expect(sugerirTipoImportacion(columnas)).toBe("ventas");
  });

  it("no distingue mayusculas ni tildes", () => {
    expect(sugerirTipoImportacion(["FECHA", "CENTRO DE COSTO", "TOTAL"])).toBe("gastos");
  });
});
