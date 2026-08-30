// Pruebas del segundo factor (TOTP). No tocan la base de datos.

import { describe, expect, it } from "vitest";
import { generateSync } from "otplib";
import {
  crearSecreto,
  uriOtpauth,
  verificarCodigo,
} from "../codigo/modulos/acceso/dos-factores.js";

describe("verificacion en dos pasos", () => {
  it("acepta el codigo actual del secreto", () => {
    const secreto = crearSecreto();
    const codigo = generateSync({ secret: secreto });
    expect(verificarCodigo(secreto, codigo)).toBe(true);
  });

  it("rechaza un codigo que no corresponde", () => {
    const secreto = crearSecreto();
    expect(verificarCodigo(secreto, "000000")).toBe(false);
  });

  it("genera un enlace otpauth con el emisor y el correo", () => {
    const uri = uriOtpauth("ana@ejemplo.com", crearSecreto());
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain("IVIASENSE");
    expect(uri).toContain("ana%40ejemplo.com");
  });
});
