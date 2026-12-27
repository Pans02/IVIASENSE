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
    // Si la falla es una regla propia (por ejemplo, "La contraseña debe tener
    // una mayuscula"), ese texto ya esta escrito para la persona: se muestra
    // tal cual. Los mensajes por defecto de Zod quedan como "Datos invalidos".
    const propia = error.issues.find((i) => i.code === "custom");
    const cuerpo: ErrorApi = {
      error: {
        codigo: "datos_invalidos",
        mensaje: propia?.message ?? "Datos invalidos",
        detalles: error.flatten(),
      },
    };
    res.status(422).json(cuerpo);
    return;
  }

  // Errores al leer el cuerpo JSON (express.json): cuerpo demasiado grande o
  // mal formado. Son errores de quien envia la peticion, no del servidor.
  const tipo =
    error && typeof error === "object" && "type" in error
      ? (error as { type: unknown }).type
      : undefined;
  if (tipo === "entity.too.large") {
    const cuerpo: ErrorApi = {
      error: { codigo: "peticion_muy_grande", mensaje: "La peticion es demasiado grande" },
    };
    res.status(413).json(cuerpo);
    return;
  }
  if (tipo === "entity.parse.failed" || tipo === "encoding.unsupported") {
    const cuerpo: ErrorApi = {
      error: { codigo: "datos_invalidos", mensaje: "El cuerpo de la peticion no es JSON valido" },
    };
    res.status(400).json(cuerpo);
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
    const demasiadoGrande =
      (error as { code: string }).code === "LIMIT_FILE_SIZE";
    const cuerpo: ErrorApi = {
      error: {
        codigo: "archivo_invalido",
        mensaje: demasiadoGrande
          ? "El archivo supera el tamaño máximo permitido (4 MB)."
          : "Envía un solo archivo de hoja de cálculo por vez.",
      },
    };
    res.status(demasiadoGrande ? 413 : 400).json(cuerpo);
    return;
  }

  registro.error({ error }, "Error no controlado");
  const cuerpo: ErrorApi = {
    error: { codigo: "error_interno", mensaje: "Ocurrio un error inesperado" },
  };
  res.status(500).json(cuerpo);
}
