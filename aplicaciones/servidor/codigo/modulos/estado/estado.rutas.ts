// Ruta de salud: comprueba que el servidor esta vivo y si la base de datos
// responde. En desarrollo tambien ofrece un resumen de datos para comprobar
// que todo el circuito funciona.

import { Router } from "express";
import type { RespuestaEstado, ResumenDatos } from "@iviasense/tipos";
import { config } from "../../configuracion/entorno.js";
import { prisma, baseDeDatosViva } from "../../base-de-datos/cliente.js";

export const rutasEstado = Router();

rutasEstado.get("/estado", async (_req, res) => {
  const respuesta: RespuestaEstado = {
    servicio: "servidor",
    estado: "ok",
    version: "0.1.0",
    fechaHora: new Date().toISOString(),
    baseDeDatos: (await baseDeDatosViva()) ? "conectada" : "sin conexion",
  };
  res.json(respuesta);
});

// Solo en desarrollo: cuenta filas de algunas tablas.
rutasEstado.get("/estado/resumen", async (_req, res) => {
  if (config.esProduccion) {
    res.status(404).json({
      error: { codigo: "no_encontrado", mensaje: "No disponible" },
    });
    return;
  }

  const [usuarios, negocios, diasEnCalendario, ventasDeEjemplo] =
    await Promise.all([
      prisma.usuario.count(),
      prisma.negocio.count(),
      prisma.dimTiempo.count(),
      prisma.factVenta.count(),
    ]);

  const resumen: ResumenDatos = {
    usuarios,
    negocios,
    diasEnCalendario,
    ventasDeEjemplo,
  };
  res.json(resumen);
});
