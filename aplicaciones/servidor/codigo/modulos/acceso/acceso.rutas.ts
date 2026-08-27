// Rutas de acceso:
//
//   POST /api/acceso/registro   crear cuenta
//   POST /api/acceso/inicio     iniciar sesion
//   POST /api/acceso/refresco   renovar el token de acceso (usa la cookie)
//   POST /api/acceso/cierre     cerrar sesion
//   GET  /api/acceso/yo         quien soy + mis negocios
//
// El token de refresco viaja en una cookie httpOnly: el JavaScript de la web
// no puede leerlo. El token de acceso se devuelve en el cuerpo y la web lo
// guarda solo en memoria.

import { Router } from "express";
import type { RespuestaAcceso } from "@iviasense/tipos";
import { config } from "../../configuracion/entorno.js";
import { ipDe, registrarAuditoria } from "../../comun/auditoria.js";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { limitePorIp } from "../../comun/middlewares/limite-peticiones.js";
import {
  esquemaInicioSesion,
  esquemaRegistro,
} from "./acceso.esquemas.js";
import {
  cerrarSesion,
  duracionAcceso,
  iniciarSesion,
  refrescar,
  registrar,
  sesionActual,
  type ResultadoAcceso,
} from "./acceso.servicio.js";

export const rutasAcceso = Router();

const NOMBRE_COOKIE = "refresco";
const RUTA_COOKIE = "/api/acceso";

// Freno por IP para registro e inicio de sesion (fuerza bruta).
const limiteAcceso = limitePorIp({ maximo: 10, ventanaSegundos: 60 });

function opcionesCookie() {
  return {
    httpOnly: true, // el JavaScript de la web no puede leerla
    secure: config.esProduccion, // en produccion, solo por HTTPS
    sameSite: "strict" as const, // no se envia desde otros sitios (anti-CSRF)
    path: RUTA_COOKIE, // solo viaja a /api/acceso
    maxAge: config.duracionTokenRefrescoDias * 24 * 60 * 60 * 1000,
  };
}

/** Deja la cookie de refresco y devuelve el cuerpo estandar de acceso. */
function responderAcceso(
  res: import("express").Response,
  resultado: ResultadoAcceso,
): void {
  res.cookie(NOMBRE_COOKIE, resultado.tokenRefresco, opcionesCookie());
  const cuerpo: RespuestaAcceso = {
    usuario: resultado.usuario,
    tokenAcceso: resultado.tokenAcceso,
    duracionAcceso,
  };
  res.status(200).json(cuerpo);
}

rutasAcceso.post("/acceso/registro", limiteAcceso, async (req, res, next) => {
  try {
    const datos = esquemaRegistro.parse(req.body);
    const ctx = { ip: ipDe(req), dispositivo: req.headers["user-agent"] };
    const resultado = await registrar(datos, ctx);

    await registrarAuditoria({
      idUsuario: resultado.usuario.id,
      accion: "registro",
      entidadAfectada: "usuario",
      idEntidad: resultado.usuario.id,
      ip: ctx.ip,
    });

    responderAcceso(res, resultado);
  } catch (error) {
    next(error);
  }
});

rutasAcceso.post("/acceso/inicio", limiteAcceso, async (req, res, next) => {
  try {
    const datos = esquemaInicioSesion.parse(req.body);
    const ctx = { ip: ipDe(req), dispositivo: req.headers["user-agent"] };
    const resultado = await iniciarSesion(datos, ctx);

    await registrarAuditoria({
      idUsuario: resultado.usuario.id,
      accion: "inicio_sesion",
      ip: ctx.ip,
    });

    responderAcceso(res, resultado);
  } catch (error) {
    next(error);
  }
});

rutasAcceso.post("/acceso/refresco", async (req, res, next) => {
  try {
    const actual = req.cookies?.[NOMBRE_COOKIE] as string | undefined;
    const ctx = { ip: ipDe(req), dispositivo: req.headers["user-agent"] };
    const resultado = await refrescar(actual, ctx);
    responderAcceso(res, resultado);
  } catch (error) {
    next(error);
  }
});

rutasAcceso.post("/acceso/cierre", async (req, res, next) => {
  try {
    const actual = req.cookies?.[NOMBRE_COOKIE] as string | undefined;
    await cerrarSesion(actual);
    res.clearCookie(NOMBRE_COOKIE, { path: RUTA_COOKIE });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

rutasAcceso.get("/acceso/yo", autenticado, async (req, res, next) => {
  try {
    const datos = await sesionActual(req.usuario!.id);
    res.json(datos);
  } catch (error) {
    next(error);
  }
});
