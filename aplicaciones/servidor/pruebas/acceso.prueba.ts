// Pruebas de las rutas de acceso que no dependen de la base de datos:
// validacion de datos y proteccion de rutas.

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";

const app = crearServidor();

describe("POST /api/acceso/registro", () => {
  it("rechaza un cuerpo vacio con 422", async () => {
    const r = await request(app).post("/api/acceso/registro").send({});
    expect(r.status).toBe(422);
    expect(r.body.error.codigo).toBe("datos_invalidos");
  });

  it("rechaza una clave corta", async () => {
    const r = await request(app)
      .post("/api/acceso/registro")
      .send({ nombre: "Ana", correo: "ana@ejemplo.com", clave: "123" });
    expect(r.status).toBe(422);
  });

  it("rechaza un correo con formato invalido", async () => {
    const r = await request(app)
      .post("/api/acceso/registro")
      .send({ nombre: "Ana", correo: "no-es-correo", clave: "clave-larga" });
    expect(r.status).toBe(422);
  });

  it("exige aceptar la politica de privacidad (consentimiento)", async () => {
    const r = await request(app).post("/api/acceso/registro").send({
      nombre: "Ana",
      correo: "ana@ejemplo.com",
      clave: "clave-larga-123",
    });
    expect(r.status).toBe(422);
  });
});

describe("POST /api/acceso/inicio", () => {
  it("rechaza un cuerpo sin clave con 422", async () => {
    const r = await request(app)
      .post("/api/acceso/inicio")
      .send({ correo: "ana@ejemplo.com" });
    expect(r.status).toBe(422);
  });
});

describe("rutas protegidas", () => {
  it("GET /api/acceso/yo sin token responde 401", async () => {
    const r = await request(app).get("/api/acceso/yo");
    expect(r.status).toBe(401);
    expect(r.body.error.codigo).toBe("no_autenticado");
  });

  it("GET /api/negocios sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios");
    expect(r.status).toBe(401);
  });

  it("GET /api/acceso/yo con token falso responde 401", async () => {
    const r = await request(app)
      .get("/api/acceso/yo")
      .set("Authorization", "Bearer esto.no.es-un-token");
    expect(r.status).toBe(401);
  });

  it("2FA, exportar y borrar cuenta exigen sesion (401)", async () => {
    for (const [metodo, ruta] of [
      ["post", "/api/acceso/2fa/iniciar"],
      ["post", "/api/acceso/2fa/activar"],
      ["get", "/api/acceso/exportar"],
      ["delete", "/api/acceso/cuenta"],
    ] as const) {
      const r = await request(app)[metodo](ruta);
      expect(r.status).toBe(401);
    }
  });
});
