// Middleware: exige un token de acceso valido.
// Lee la cabecera "Authorization: Bearer <token>", lo verifica y carga al
// usuario en req.usuario. Si algo falla, responde 401 y no continua.

import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../base-de-datos/cliente.js";
import { ErrorNoAutenticado } from "../errores.js";
import { verificarTokenAcceso } from "../../modulos/acceso/tokens.js";

function tokenDeLaCabecera(req: Request): string | undefined {
  const cabecera = req.headers.authorization;
  if (!cabecera?.startsWith("Bearer ")) return undefined;
  return cabecera.slice("Bearer ".length).trim() || undefined;
}

export async function autenticado(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = tokenDeLaCabecera(req);
    if (!token) throw new ErrorNoAutenticado("Falta el token de acceso");

    const contenido = await verificarTokenAcceso(token).catch(() => {
      throw new ErrorNoAutenticado("Token de acceso invalido o caducado");
    });

    const usuario = await prisma.usuario.findUnique({
      where: { id: contenido.sub },
      select: {
        id: true,
        nombre: true,
        correo: true,
        rolGeneral: true,
        estado: true,
      },
    });

    if (!usuario || usuario.estado !== "activo") {
      throw new ErrorNoAutenticado("La cuenta no existe o no esta activa");
    }

    req.usuario = {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rolGeneral: usuario.rolGeneral,
    };
    next();
  } catch (error) {
    next(error);
  }
}
