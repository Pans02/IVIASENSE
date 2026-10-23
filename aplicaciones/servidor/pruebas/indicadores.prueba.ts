// Pruebas de indicadores que no dependen de la base de datos: proteccion de
// rutas y validacion de parametros (el catalogo en si es una lista blanca,
// asi que tambien se comprueba que un nombre desconocido no se ejecuta).

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";
import {
  buscarIndicador,
  CATALOGO_INDICADORES,
} from "../codigo/modulos/indicadores/indicadores.catalogo.js";
import {
  esquemaParametrosEstancados,
  esquemaParametrosProductos,
  esquemaRangoFechas,
} from "../codigo/modulos/indicadores/indicadores.esquemas.js";

const app = crearServidor();

describe("rutas de indicadores", () => {
  it("catalogo sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/indicadores");
    expect(r.status).toBe(401);
  });

  it("ejecutar un indicador sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/indicadores/resumen");
    expect(r.status).toBe(401);
  });
});

describe("catalogo de indicadores (lista blanca)", () => {
  it("solo conoce los indicadores publicados", () => {
    const nombres = CATALOGO_INDICADORES.map((i) => i.nombre).sort();
    expect(nombres).toEqual([
      "concentracion",
      "dia_semana",
      "estancados",
      "productos",
      "resumen",
      "tendencia",
      "tendencia_semanal",
      "ventas_medio_pago",
      "ventas_sucursal",
    ]);
  });

  it("no encuentra un nombre fuera de la lista blanca", () => {
    expect(buscarIndicador("borrar_todo")).toBeUndefined();
  });
});

describe("validacion de parametros", () => {
  it("rango de fechas es opcional", () => {
    expect(esquemaRangoFechas.parse({})).toEqual({});
  });

  it("rechaza fechas con formato invalido", () => {
    expect(esquemaRangoFechas.safeParse({ desde: "18-06-2026" }).success).toBe(
      false,
    );
  });

  it("acepta idImportacion para ver el aporte de un solo archivo", () => {
    const p = esquemaRangoFechas.parse({ idImportacion: "abc123" });
    expect(p.idImportacion).toBe("abc123");
  });

  it("productos aplica valores por defecto", () => {
    const p = esquemaParametrosProductos.parse({});
    expect(p).toEqual({ direccion: "mas", criterio: "cantidad", limite: 10 });
  });

  it("productos rechaza un criterio desconocido", () => {
    const r = esquemaParametrosProductos.safeParse({ criterio: "nose" });
    expect(r.success).toBe(false);
  });

  it("productos limita el maximo a 50", () => {
    const r = esquemaParametrosProductos.safeParse({ limite: "500" });
    expect(r.success).toBe(false);
  });

  it("estancados aplica limite 10 por defecto (el umbral de dias ya no es un parametro: se calcula solo)", () => {
    const p = esquemaParametrosEstancados.parse({});
    expect(p).toEqual({ limite: 10 });
  });

  it("estancados rechaza un limite fuera de rango", () => {
    const r = esquemaParametrosEstancados.safeParse({ limite: 500 });
    expect(r.success).toBe(false);
  });
});
