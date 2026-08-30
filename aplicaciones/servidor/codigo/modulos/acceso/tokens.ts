// Dos tipos de credencial:
//
//   Token de acceso   -> JWT firmado (HS256). Corto (minutos). Viaja en la
//                        cabecera Authorization. El servidor solo lo verifica,
//                        no consulta la base de datos.
//   Token de refresco -> cadena aleatoria opaca. Larga (semanas). Viaja en una
//                        cookie. En la base solo se guarda su hash SHA-256, en
//                        la tabla "sesiones", para poder revocarlo.

import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { config } from "../../configuracion/entorno.js";

const claveAcceso = new TextEncoder().encode(config.claveTokenAcceso);

export interface ContenidoTokenAcceso {
  /** id del usuario */
  sub: string;
}

/** Crea un token de acceso para un usuario. */
export async function firmarTokenAcceso(idUsuario: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(idUsuario)
    .setIssuedAt()
    .setExpirationTime(`${config.duracionTokenAccesoSegundos}s`)
    .sign(claveAcceso);
}

/** Verifica un token de acceso. Lanza si es invalido o esta caducado. */
export async function verificarTokenAcceso(
  token: string,
): Promise<ContenidoTokenAcceso> {
  // Se fija el algoritmo para evitar ataques de confusion de algoritmo.
  const { payload } = await jwtVerify(token, claveAcceso, {
    algorithms: ["HS256"],
  });
  if (!payload.sub) throw new Error("token sin sujeto");
  return { sub: payload.sub };
}

/** Genera un token de refresco nuevo y su hash (lo que se guarda en la base). */
export function generarTokenRefresco(): { token: string; hash: string } {
  const token = randomBytes(32).toString("hex");
  return { token, hash: hashTokenRefresco(token) };
}

/** Hash SHA-256 de un token de refresco. Determinista: sirve para buscar. */
export function hashTokenRefresco(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Fecha de expiracion de un token de refresco creado ahora. */
export function expiracionRefresco(): Date {
  const dias = config.duracionTokenRefrescoDias;
  return new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
}
