// Contraseñas seguras (registro y cambio de clave) y errores de lectura del
// cuerpo de la peticion (JSON mal formado o demasiado grande).

import { describe, expect, it } from "vitest";
import { reglasQueFaltan } from "@iviasense/tipos/clave";
import {
  esquemaCambiarClave,
  esquemaInicioSesion,
  esquemaRegistro,
} from "../codigo/modulos/acceso/acceso.esquemas.js";
import request from "supertest";
import { crearServidor } from "../codigo/aplicacion/servidor.js";

const registro = (clave: string) =>
  esquemaRegistro.safeParse({
    nombre: "Ana",
    correo: "ana@ejemplo.com",
    clave,
    consentimiento: true,
  });

describe("contraseña segura", () => {
  it("dice exactamente que regla falta", () => {
    expect(reglasQueFaltan("corta")).toEqual(["largo", "mayuscula", "numero", "simbolo"]);
    expect(reglasQueFaltan("sinmayuscula1!")).toEqual(["mayuscula"]);
    expect(reglasQueFaltan("SINMINUSCULA1!")).toEqual(["minuscula"]);
    expect(reglasQueFaltan("SinNumeros!!")).toEqual(["numero"]);
    expect(reglasQueFaltan("SinSimbolo123")).toEqual(["simbolo"]);
    expect(reglasQueFaltan("Panadería#2026")).toEqual([]);
    // Minimo de 7 caracteres: 7 alcanza, 6 no.
    expect(reglasQueFaltan("Ab#1234")).toEqual([]);
    expect(reglasQueFaltan("Ab#123")).toEqual(["largo"]);
  });

  it("el registro rechaza una clave debil y explica que le falta", () => {
    const r = registro("clave-larga-123");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("una mayuscula");
    expect(registro("ClaveSegura2026!").success).toBe(true);
  });

  it("el cambio de clave exige una clave segura y distinta de la actual", () => {
    expect(
      esquemaCambiarClave.safeParse({ claveActual: "Vieja#2026x", claveNueva: "12345678" })
        .success,
    ).toBe(false);
    expect(
      esquemaCambiarClave.safeParse({ claveActual: "Igual#2026x", claveNueva: "Igual#2026x" })
        .success,
    ).toBe(false);
    expect(
      esquemaCambiarClave.safeParse({ claveActual: "Vieja#2026x", claveNueva: "Nueva#2026x" })
        .success,
    ).toBe(true);
  });

  it("el inicio de sesion no exige las reglas (cuentas creadas antes siguen entrando)", () => {
    expect(
      esquemaInicioSesion.safeParse({ correo: "demo@iviasense.local", clave: "demo12345" })
        .success,
    ).toBe(true);
  });
});

describe("cuerpo de la peticion invalido", () => {
  const app = crearServidor();

  it("un JSON mal formado responde 400, sin error interno", async () => {
    const r = await request(app)
      .post("/api/acceso/inicio")
      .set("Content-Type", "application/json")
      .send("{ esto no es json");
    expect(r.status).toBe(400);
    expect(r.body.error.codigo).toBe("datos_invalidos");
  });

  it("un JSON de mas de 1 MB responde 413, sin error interno", async () => {
    const r = await request(app)
      .post("/api/acceso/inicio")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ correo: "a@b.cl", clave: "x".repeat(2 * 1024 * 1024) }));
    expect(r.status).toBe(413);
  });

  it("la clave debil explica en el mensaje que le falta", async () => {
    const r = await request(app)
      .post("/api/acceso/registro")
      .send({ nombre: "Ana", correo: "ana@ejemplo.com", clave: "clavedebil1", consentimiento: true });
    expect(r.status).toBe(422);
    expect(r.body.error.mensaje).toContain("una mayuscula");
  });
});
