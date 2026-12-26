// Limite de intentos de inicio de sesion. Dos capas:
//
//   1. Por usuario: "usuarios.intentos_fallidos" y "usuarios.bloqueado_hasta".
//      Tras varios fallos seguidos, la cuenta queda bloqueada un rato.
//   2. Registro completo en "intentos_login" (con IP) para auditoria y para
//      poder analizar ataques mas adelante.

import { prisma } from "../../base-de-datos/cliente.js";
import { config } from "../../configuracion/entorno.js";

/** Anota el intento en la tabla de auditoria de intentos. */
export function registrarIntento(
  correo: string,
  exito: boolean,
  ip?: string,
): Promise<unknown> {
  return prisma.intentoLogin.create({
    data: { correo: correo.toLowerCase(), exito, ip },
  });
}

/** True si la cuenta esta bloqueada ahora mismo por demasiados fallos. */
export function cuentaBloqueada(bloqueadoHasta: Date | null): boolean {
  return bloqueadoHasta !== null && bloqueadoHasta.getTime() > Date.now();
}

/** Suma un fallo al usuario y lo bloquea si llega al limite (5 por defecto).
 * Cuentan igual una contraseña incorrecta al iniciar sesion o al cambiarla, y
 * un codigo de verificacion en dos pasos incorrecto: los tres comparten el
 * mismo contador, asi no hay un camino para seguir probando sin limite. */
export async function sumarFallo(
  idUsuario: string,
): Promise<{ restantes: number; bloqueada: boolean }> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    select: { intentosFallidos: true },
  });
  if (!usuario) return { restantes: 0, bloqueada: false };

  const fallos = usuario.intentosFallidos + 1;
  const alcanzaLimite = fallos >= config.maxIntentosLogin;

  await prisma.usuario.update({
    where: { id: idUsuario },
    data: {
      intentosFallidos: fallos,
      bloqueadoHasta: alcanzaLimite
        ? new Date(Date.now() + config.bloqueoLoginMinutos * 60 * 1000)
        : null,
    },
  });
  return {
    restantes: Math.max(0, config.maxIntentosLogin - fallos),
    bloqueada: alcanzaLimite,
  };
}

/** Mensaje para la cuenta recien bloqueada o que sigue bloqueada. */
export function mensajeBloqueo(): string {
  return `Por seguridad, la cuenta quedo bloqueada ${config.bloqueoLoginMinutos} minutos tras ${config.maxIntentosLogin} intentos fallidos. Intentalo mas tarde.`;
}

/** Borra el contador de fallos tras un inicio de sesion correcto. */
export function limpiarFallos(idUsuario: string): Promise<unknown> {
  return prisma.usuario.update({
    where: { id: idUsuario },
    data: { intentosFallidos: 0, bloqueadoHasta: null },
  });
}
