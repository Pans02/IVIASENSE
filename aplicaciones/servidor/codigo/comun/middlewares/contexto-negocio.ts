// Middlewares de seguridad por negocio. Se usan despues de "autenticado".
//
//   contextoNegocio  -> comprueba que req.usuario tiene acceso al negocio
//                       del parametro :idNegocio y guarda el rol.
//   exigeRolNegocio  -> exige un rol concreto dentro del negocio.
//
// Con esto, ninguna ruta de negocio puede ver datos de otro negocio: el
// aislamiento se aplica siempre aqui, en un solo sitio.

import type { NextFunction, Request, Response } from "express";
import type { RolNegocio } from "@prisma/client";
import { prisma } from "../../base-de-datos/cliente.js";
import {
  ErrorNoAutenticado,
  ErrorNoEncontrado,
  ErrorSinPermiso,
} from "../errores.js";

export async function contextoNegocio(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) throw new ErrorNoAutenticado();

    const idNegocio = req.params.idNegocio;
    if (!idNegocio) throw new ErrorNoEncontrado("Negocio no indicado");

    const acceso = await prisma.usuarioNegocio.findUnique({
      where: {
        idUsuario_idNegocio: { idUsuario: req.usuario.id, idNegocio },
      },
      include: { negocio: { select: { id: true, nombre: true } } },
    });

    // Mismo error si el negocio no existe o si no es suyo: no se filtra la
    // existencia de negocios ajenos.
    if (!acceso) throw new ErrorNoEncontrado("Negocio no encontrado");

    req.negocio = acceso.negocio;
    req.rolEnNegocio = acceso.rolNegocio;
    next();
  } catch (error) {
    next(error);
  }
}

export function exigeRolNegocio(...rolesPermitidos: RolNegocio[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.rolEnNegocio || !rolesPermitidos.includes(req.rolEnNegocio)) {
      next(new ErrorSinPermiso("Necesitas ser administrador del negocio"));
      return;
    }
    next();
  };
}
