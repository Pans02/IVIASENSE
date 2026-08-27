// Rutas de negocios. Todas exigen sesion iniciada. Las que actuan sobre un
// negocio concreto pasan por "negocioPropio", que comprueba que ese negocio
// es de quien hace la peticion (aislamiento).
//
//   GET    /api/negocios                 mis negocios
//   POST   /api/negocios                 crear negocio
//   GET    /api/negocios/:idNegocio      ver negocio
//   PATCH  /api/negocios/:idNegocio      editar negocio
//   DELETE /api/negocios/:idNegocio      eliminar negocio

import { Router } from "express";
import {
  ipDe,
  registrarAuditoria,
  registrarHistorial,
} from "../../comun/auditoria.js";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { negocioPropio } from "../../comun/middlewares/negocio-propio.js";
import {
  esquemaActualizarNegocio,
  esquemaCrearNegocio,
} from "./negocios.esquemas.js";
import {
  actualizarNegocio,
  crearNegocio,
  eliminarNegocio,
  listarNegociosDe,
  obtenerNegocio,
} from "./negocios.servicio.js";

export const rutasNegocios = Router();

rutasNegocios.get("/negocios", autenticado, async (req, res, next) => {
  try {
    res.json(await listarNegociosDe(req.usuario!.id));
  } catch (error) {
    next(error);
  }
});

rutasNegocios.post("/negocios", autenticado, async (req, res, next) => {
  try {
    const datos = esquemaCrearNegocio.parse(req.body);
    const negocio = await crearNegocio(req.usuario!.id, datos);

    await registrarHistorial(
      negocio.id,
      "negocio_creado",
      `Creado por ${req.usuario!.correo}`,
    );
    await registrarAuditoria({
      idUsuario: req.usuario!.id,
      accion: "crear_negocio",
      entidadAfectada: "negocio",
      idEntidad: negocio.id,
      ip: ipDe(req),
    });

    res.status(201).json(negocio);
  } catch (error) {
    next(error);
  }
});

rutasNegocios.get(
  "/negocios/:idNegocio",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await obtenerNegocio(req.negocio!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.patch(
  "/negocios/:idNegocio",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const cambios = esquemaActualizarNegocio.parse(req.body);
      const negocio = await actualizarNegocio(req.negocio!.id, cambios);

      await registrarHistorial(negocio.id, "negocio_editado");
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "editar_negocio",
        entidadAfectada: "negocio",
        idEntidad: negocio.id,
        ip: ipDe(req),
        detalles: { campos: Object.keys(cambios) },
      });

      res.json(negocio);
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.delete(
  "/negocios/:idNegocio",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const idNegocio = req.negocio!.id;
      await eliminarNegocio(idNegocio);

      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "eliminar_negocio",
        entidadAfectada: "negocio",
        idEntidad: idNegocio,
        ip: ipDe(req),
      });

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);
