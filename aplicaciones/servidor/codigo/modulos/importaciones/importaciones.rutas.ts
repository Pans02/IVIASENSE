// Rutas de carga de archivos de un negocio.
//
//   POST   /api/negocios/:idNegocio/importaciones        subir un archivo
//   GET    /api/negocios/:idNegocio/importaciones        historial
//   GET    /api/negocios/:idNegocio/importaciones/:id    detalle + vista previa
//   DELETE /api/negocios/:idNegocio/importaciones/:id    elimina archivo + analisis
//
// Pasan por "autenticado" y "negocioPropio": solo el dueño del negocio.

import { Router } from "express";
import { extname } from "node:path";
import multer from "multer";
import { config } from "../../configuracion/entorno.js";
import { ipDe, registrarAuditoria, registrarHistorial } from "../../comun/auditoria.js";
import { ErrorDatosInvalidos } from "../../comun/errores.js";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { negocioPropio } from "../../comun/middlewares/negocio-propio.js";
import {
  crearImportacion,
  eliminarImportacion,
  listarImportaciones,
  obtenerImportacion,
  procesarImportacion,
} from "./importaciones.servicio.js";
import { EXTENSIONES } from "./lectura.js";

// En Vercel el cuerpo de una peticion no puede superar ~4,5 MB: se limita a
// 4 MB (en todo entorno, para que el comportamiento sea el mismo) y asi se
// responde con un mensaje claro en vez del error de la plataforma.
const LIMITE_VERCEL_BYTES = 4 * 1024 * 1024;
const maximoBytes = Math.min(config.maxArchivoBytes, LIMITE_VERCEL_BYTES);

const subida = multer({
  storage: multer.memoryStorage(),
  // Un solo archivo, sin campos extra: nada de lotes ni cuerpos inflados.
  limits: { fileSize: maximoBytes, files: 1, fields: 5, parts: 6 },
  // Rechazo inmediato por extension: un video o documento no llega a
  // guardarse en memoria. El contenido real se revisa luego en el servicio.
  fileFilter: (_req, archivo, cb) => {
    const ext = extname(archivo.originalname).toLowerCase();
    if (EXTENSIONES.includes(ext as (typeof EXTENSIONES)[number])) {
      cb(null, true);
    } else {
      cb(
        new ErrorDatosInvalidos(
          "Formato no admitido. Solo se aceptan hojas de cálculo .csv, .xlsx o .xls.",
        ),
      );
    }
  },
});

export const rutasImportaciones = Router();

rutasImportaciones.post(
  "/negocios/:idNegocio/importaciones",
  autenticado,
  negocioPropio,
  subida.single("archivo"),
  async (req, res, next) => {
    try {
      if (!req.file) throw new ErrorDatosInvalidos("Falta el archivo");

      const detalle = await crearImportacion(req.negocio!.id, {
        nombreOriginal: req.file.originalname,
        tamano: req.file.size,
        buffer: req.file.buffer,
      });

      await registrarHistorial(
        req.negocio!.id,
        "archivo_subido",
        `${detalle.archivo} (${detalle.estado})`,
      );
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "subir_archivo",
        entidadAfectada: "importacion",
        idEntidad: detalle.id,
        ip: ipDe(req),
        detalles: { idNegocio: req.negocio!.id, estado: detalle.estado },
      });

      res.status(201).json(detalle);
    } catch (error) {
      next(error);
    }
  },
);

rutasImportaciones.get(
  "/negocios/:idNegocio/importaciones",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await listarImportaciones(req.negocio!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasImportaciones.get(
  "/negocios/:idNegocio/importaciones/:id",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await obtenerImportacion(req.negocio!.id, req.params.id!));
    } catch (error) {
      next(error);
    }
  },
);

rutasImportaciones.delete(
  "/negocios/:idNegocio/importaciones/:id",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      // Borrado permanente (archivo + ventas cargadas de ese archivo): exige
      // que el cliente confirme la intencion explicitamente en el cuerpo.
      if (req.body?.confirmar !== true) {
        throw new ErrorDatosInvalidos(
          "Confirma el borrado permanente con { \"confirmar\": true }",
        );
      }

      await eliminarImportacion(req.negocio!.id, req.params.id!);

      await registrarHistorial(req.negocio!.id, "archivo_eliminado");
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "eliminar_importacion",
        entidadAfectada: "importacion",
        idEntidad: req.params.id!,
        ip: ipDe(req),
        detalles: { idNegocio: req.negocio!.id },
      });

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);

rutasImportaciones.post(
  "/negocios/:idNegocio/importaciones/:id/procesar",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const tipo = req.body?.tipo === "gastos" ? "gastos" : "ventas";
      const detalle = await procesarImportacion(
        req.negocio!.id,
        req.params.id!,
        tipo,
      );
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "procesar_importacion",
        entidadAfectada: "importacion",
        idEntidad: detalle.id,
        ip: ipDe(req),
        detalles: {
          idNegocio: req.negocio!.id,
          cargados: detalle.registrosValidos,
          conError: detalle.registrosError,
          tipo,
        },
      });
      res.json(detalle);
    } catch (error) {
      next(error);
    }
  },
);
