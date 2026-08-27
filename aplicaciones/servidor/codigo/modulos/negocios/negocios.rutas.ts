// Rutas de negocios y de sus miembros. Todas exigen sesion iniciada.
// Las que tocan un negocio concreto pasan por "contextoNegocio", que aplica
// el aislamiento; las que cambian datos, ademas por "exigeRolNegocio".
//
//   GET    /api/negocios                         mis negocios
//   POST   /api/negocios                         crear negocio
//   GET    /api/negocios/:idNegocio              ver negocio
//   PATCH  /api/negocios/:idNegocio              editar negocio (admin)
//   GET    /api/negocios/:idNegocio/usuarios     miembros
//   POST   /api/negocios/:idNegocio/usuarios     dar acceso (admin)
//   PATCH  /api/negocios/:idNegocio/usuarios/:idUsuario   cambiar rol (admin)
//   DELETE /api/negocios/:idNegocio/usuarios/:idUsuario   quitar acceso (admin)

import { Router } from "express";
import { ipDe, registrarAuditoria, registrarHistorial } from "../../comun/auditoria.js";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import {
  contextoNegocio,
  exigeRolNegocio,
} from "../../comun/middlewares/contexto-negocio.js";
import {
  esquemaActualizarNegocio,
  esquemaAgregarMiembro,
  esquemaCambiarRol,
  esquemaCrearNegocio,
} from "./negocios.esquemas.js";
import {
  actualizarNegocio,
  agregarMiembro,
  cambiarRolMiembro,
  crearNegocio,
  listarMiembros,
  listarNegociosDe,
  obtenerNegocio,
  quitarMiembro,
} from "./negocios.servicio.js";

export const rutasNegocios = Router();

const soloAdmin = exigeRolNegocio("administrador");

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

    await registrarHistorial(negocio.id, "negocio_creado", `Creado por ${req.usuario!.correo}`);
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
  contextoNegocio,
  async (req, res, next) => {
    try {
      res.json(await obtenerNegocio(req.negocio!.id, req.rolEnNegocio!));
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.patch(
  "/negocios/:idNegocio",
  autenticado,
  contextoNegocio,
  soloAdmin,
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

rutasNegocios.get(
  "/negocios/:idNegocio/usuarios",
  autenticado,
  contextoNegocio,
  async (req, res, next) => {
    try {
      res.json(await listarMiembros(req.negocio!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.post(
  "/negocios/:idNegocio/usuarios",
  autenticado,
  contextoNegocio,
  soloAdmin,
  async (req, res, next) => {
    try {
      const { correo, rol } = esquemaAgregarMiembro.parse(req.body);
      const miembro = await agregarMiembro(req.negocio!.id, correo, rol);

      await registrarHistorial(
        req.negocio!.id,
        "miembro_agregado",
        `${correo} como ${rol}`,
      );
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "agregar_miembro",
        entidadAfectada: "usuario_negocio",
        idEntidad: miembro.idUsuario,
        ip: ipDe(req),
        detalles: { idNegocio: req.negocio!.id, rol },
      });

      res.status(201).json(miembro);
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.patch(
  "/negocios/:idNegocio/usuarios/:idUsuario",
  autenticado,
  contextoNegocio,
  soloAdmin,
  async (req, res, next) => {
    try {
      const { rol } = esquemaCambiarRol.parse(req.body);
      const miembro = await cambiarRolMiembro(
        req.negocio!.id,
        req.params.idUsuario!,
        rol,
      );

      await registrarHistorial(
        req.negocio!.id,
        "rol_cambiado",
        `${miembro.correo} -> ${rol}`,
      );
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "cambiar_rol_miembro",
        entidadAfectada: "usuario_negocio",
        idEntidad: miembro.idUsuario,
        ip: ipDe(req),
        detalles: { idNegocio: req.negocio!.id, rol },
      });

      res.json(miembro);
    } catch (error) {
      next(error);
    }
  },
);

rutasNegocios.delete(
  "/negocios/:idNegocio/usuarios/:idUsuario",
  autenticado,
  contextoNegocio,
  soloAdmin,
  async (req, res, next) => {
    try {
      await quitarMiembro(req.negocio!.id, req.params.idUsuario!);

      await registrarHistorial(req.negocio!.id, "miembro_quitado");
      await registrarAuditoria({
        idUsuario: req.usuario!.id,
        accion: "quitar_miembro",
        entidadAfectada: "usuario_negocio",
        idEntidad: req.params.idUsuario,
        ip: ipDe(req),
        detalles: { idNegocio: req.negocio!.id },
      });

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);
