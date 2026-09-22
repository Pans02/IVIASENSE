// Pruebas del chatbot de IA que no dependen de Groq ni de la base de datos:
// proteccion de rutas y validacion de la pregunta (Mes 3, Semana 9).

import { describe, expect, it } from "vitest";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";
import { esquemaPreguntaChat } from "../codigo/modulos/ia/ia.esquemas.js";

const app = crearServidor();

describe("rutas de ia", () => {
  it("cupo sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/ia/cupo");
    expect(r.status).toBe(401);
  });

  it("chat sin token responde 401", async () => {
    const r = await request(app)
      .post("/api/negocios/abc/ia/chat")
      .send({ pregunta: "hola" });
    expect(r.status).toBe(401);
  });

  it("listar conversaciones sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/ia/conversaciones");
    expect(r.status).toBe(401);
  });

  it("crear conversacion sin token responde 401", async () => {
    const r = await request(app).post("/api/negocios/abc/ia/conversaciones");
    expect(r.status).toBe(401);
  });

  it("ver una conversacion sin token responde 401", async () => {
    const r = await request(app).get("/api/negocios/abc/ia/conversaciones/xyz");
    expect(r.status).toBe(401);
  });

  it("borrar una conversacion sin token responde 401", async () => {
    const r = await request(app).delete("/api/negocios/abc/ia/conversaciones/xyz");
    expect(r.status).toBe(401);
  });
});

describe("validacion de la pregunta", () => {
  it("rechaza una pregunta vacia", () => {
    const resultado = esquemaPreguntaChat.safeParse({ pregunta: "  " });
    expect(resultado.success).toBe(false);
  });

  it("rechaza una pregunta demasiado larga", () => {
    const resultado = esquemaPreguntaChat.safeParse({ pregunta: "x".repeat(501) });
    expect(resultado.success).toBe(false);
  });

  it("acepta una pregunta normal y le quita espacios de sobra", () => {
    const resultado = esquemaPreguntaChat.safeParse({ pregunta: "  ¿Cuanto vendi?  " });
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.pregunta).toBe("¿Cuanto vendi?");
    }
  });

  it("acepta una pregunta sin idConversacion (crea una nueva)", () => {
    const resultado = esquemaPreguntaChat.safeParse({ pregunta: "hola" });
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.idConversacion).toBeUndefined();
    }
  });

  it("acepta una pregunta con un idConversacion valido", () => {
    const resultado = esquemaPreguntaChat.safeParse({
      pregunta: "hola",
      idConversacion: "cjld2cjxh0000qzrmn831i7rn",
    });
    expect(resultado.success).toBe(true);
  });

  it("rechaza un idConversacion que no tiene forma de cuid", () => {
    const resultado = esquemaPreguntaChat.safeParse({
      pregunta: "hola",
      idConversacion: "no-es-un-cuid",
    });
    expect(resultado.success).toBe(false);
  });
});
