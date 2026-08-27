// Pruebas de los tokens de sesion (no tocan la base de datos).

import { describe, expect, it } from "vitest";
import {
  firmarTokenAcceso,
  generarTokenRefresco,
  hashTokenRefresco,
  verificarTokenAcceso,
} from "../codigo/modulos/acceso/tokens.js";

describe("token de acceso", () => {
  it("se firma y se vuelve a leer el id del usuario", async () => {
    const token = await firmarTokenAcceso("usuario-123");
    const contenido = await verificarTokenAcceso(token);
    expect(contenido.sub).toBe("usuario-123");
  });

  it("rechaza un token manipulado", async () => {
    const token = await firmarTokenAcceso("usuario-123");
    const roto = token.slice(0, -3) + "aaa";
    await expect(verificarTokenAcceso(roto)).rejects.toThrow();
  });
});

describe("token de refresco", () => {
  it("el hash es determinista y distinto del token", () => {
    const { token, hash } = generarTokenRefresco();
    expect(hash).not.toBe(token);
    expect(hashTokenRefresco(token)).toBe(hash);
  });

  it("dos tokens seguidos son distintos", () => {
    expect(generarTokenRefresco().token).not.toBe(generarTokenRefresco().token);
  });
});
