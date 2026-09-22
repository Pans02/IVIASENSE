// Rutas de indicadores de un negocio.
//
//   GET /api/negocios/:idNegocio/indicadores             catalogo disponible
//   GET /api/negocios/:idNegocio/indicadores/:nombre     ejecuta un indicador
//
// Pasan por "autenticado" y "negocioPropio": solo el dueño del negocio.
// El nombre del indicador se busca en una lista blanca (CATALOGO_INDICADORES);
// no se ejecuta ninguna consulta que no este ahi.

import { Router } from "express";
import type { IndicadorCatalogo } from "@iviasense/tipos";
import { ErrorDatosInvalidos, ErrorNoEncontrado } from "../../comun/errores.js";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { negocioPropio } from "../../comun/middlewares/negocio-propio.js";
import { buscarIndicador, CATALOGO_INDICADORES } from "./indicadores.catalogo.js";

export const rutasIndicadores = Router();

rutasIndicadores.get(
  "/negocios/:idNegocio/indicadores",
  autenticado,
  negocioPropio,
  (_req, res) => {
    const catalogo: IndicadorCatalogo[] = CATALOGO_INDICADORES.map((i) => ({
      nombre: i.nombre,
      descripcion: i.descripcion,
    }));
    res.json(catalogo);
  },
);

rutasIndicadores.get(
  "/negocios/:idNegocio/indicadores/:nombre",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const indicador = buscarIndicador(req.params.nombre!);
      if (!indicador) throw new ErrorNoEncontrado("Indicador no encontrado");

      const parseo = indicador.parametros.safeParse(req.query);
      if (!parseo.success) {
        throw new ErrorDatosInvalidos(
          "Parametros invalidos",
          parseo.error.flatten(),
        );
      }

      const resultado = await indicador.ejecutar(req.negocio!.id, parseo.data);
      res.json(resultado);
    } catch (error) {
      next(error);
    }
  },
);
