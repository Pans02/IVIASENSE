// Middleware de aislamiento. Se usa despues de "autenticado".
//
// Comprueba que el negocio del parametro :idNegocio existe y que su dueño es
// quien hace la peticion. Si no, responde 404 (el mismo error tanto si el
// negocio no existe como si es de otra persona: nunca se revela la existencia
// de negocios ajenos).
//
// Este es el unico punto donde se aplica el aislamiento entre negocios.

import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../base-de-datos/cliente.js";
import { ErrorNoAutenticado, ErrorNoEncontrado } from "../errores.js";

export async function negocioPropio(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) throw new ErrorNoAutenticado();

    const idNegocio = req.params.idNegocio;
    if (!idNegocio) throw new ErrorNoEncontrado("Negocio no indicado");

    const negocio = await prisma.negocio.findUnique({
      where: { id: idNegocio },
      select: { id: true, nombre: true, idPropietario: true },
    });

    if (!negocio || negocio.idPropietario !== req.usuario.id) {
      throw new ErrorNoEncontrado("Negocio no encontrado");
    }

    req.negocio = { id: negocio.id, nombre: negocio.nombre };
    next();
  } catch (error) {
    next(error);
  }
}
