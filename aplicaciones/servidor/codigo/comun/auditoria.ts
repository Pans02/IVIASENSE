// Ayudantes para dejar rastro de las acciones importantes:
//
//   auditoria         -> quien hizo que y desde donde (toda la plataforma).
//   historial_negocio -> linea de tiempo visible dentro de un negocio.
//
// Nunca deben romper la operacion principal: si fallan, solo se registra el
// aviso en el log.

import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../base-de-datos/cliente.js";
import { registro } from "./registro.js";

/** IP de origen de la peticion (para auditoria y limite por IP).
 *  Usa req.ip, que respeta el ajuste "trust proxy" de Express: solo se hace
 *  caso a la cabecera X-Forwarded-For cuando hay un proxy de confianza
 *  configurado (CONFIAR_EN_PROXY). Asi un cliente no puede falsear su IP. */
export function ipDe(req: Request): string | undefined {
  return req.ip ?? req.socket.remoteAddress ?? undefined;
}

interface DatosAuditoria {
  idUsuario?: string;
  accion: string;
  entidadAfectada?: string;
  idEntidad?: string;
  ip?: string;
  detalles?: Record<string, unknown>;
}

export async function registrarAuditoria(datos: DatosAuditoria): Promise<void> {
  try {
    await prisma.auditoria.create({
      data: {
        idUsuario: datos.idUsuario,
        accion: datos.accion,
        entidadAfectada: datos.entidadAfectada,
        idEntidad: datos.idEntidad,
        ipOrigen: datos.ip,
        detalles: datos.detalles as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (error) {
    registro.warn({ error }, "No se pudo escribir en auditoria");
  }
}

export async function registrarHistorial(
  idNegocio: string,
  evento: string,
  descripcion?: string,
): Promise<void> {
  try {
    await prisma.historialNegocio.create({
      data: { idNegocio, evento, descripcion },
    });
  } catch (error) {
    registro.warn({ error }, "No se pudo escribir en historial_negocio");
  }
}
