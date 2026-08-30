// Manejador central de errores. Toda ruta que falle termina aqui, y aqui se
// decide que responder al navegador. Nunca se filtran detalles internos.

import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ErrorApi } from "@iviasense/tipos";
import { ErrorAplicacion } from "./errores.js";
import { registro } from "./registro.js";

export function rutaNoEncontrada(_req: Request, res: Response): void {
  const cuerpo: ErrorApi = {
    error: { codigo: "ruta_no_encontrada", mensaje: "La ruta no existe" },
  };
  res.status(404).json(cuerpo);
}

export function manejadorErrores(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ErrorAplicacion) {
    const cuerpo: ErrorApi = {
      error: {
        codigo: error.codigo,
        mensaje: error.message,
        detalles: error.detalles,
      },
    };
    res.status(error.estadoHttp).json(cuerpo);
    return;
  }

  if (error instanceof ZodError) {
    const cuerpo: ErrorApi = {
      error: {
        codigo: "datos_invalidos",
        mensaje: "Datos invalidos",
        detalles: error.flatten(),
      },
    };
    res.status(422).json(cuerpo);
    return;
  }

  // Errores de subida de archivos (multer): p. ej. archivo demasiado grande.
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    (error as { code: string }).code.startsWith("LIMIT_")
  ) {
    const cuerpo: ErrorApi = {
      error: {
        codigo: "archivo_invalido",
        mensaje: "El archivo es demasiado grande o no se pudo procesar",
      },
    };
    res.status(413).json(cuerpo);
    return;
  }

  registro.error({ error }, "Error no controlado");
  const cuerpo: ErrorApi = {
    error: { codigo: "error_interno", mensaje: "Ocurrio un error inesperado" },
  };
  res.status(500).json(cuerpo);
}
