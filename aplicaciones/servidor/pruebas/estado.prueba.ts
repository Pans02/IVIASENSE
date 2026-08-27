// Prueba minima: la ruta de salud responde "ok".

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";

describe("GET /api/estado", () => {
  it("devuelve estado ok", async () => {
    const app = crearServidor();
    const respuesta = await request(app).get("/api/estado");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.servicio).toBe("servidor");
    expect(respuesta.body.estado).toBe("ok");
  });

  it("devuelve 404 en una ruta desconocida", async () => {
    const app = crearServidor();
    const respuesta = await request(app).get("/api/no-existe");

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.codigo).toBe("ruta_no_encontrada");
  });
});
