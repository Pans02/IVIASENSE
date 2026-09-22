// Rutas del chatbot de IA de un negocio (Mes 3, Semana 9-10).
//
//   GET  /api/negocios/:idNegocio/ia/cupo            cuantas preguntas quedan hoy
//   GET  /api/negocios/:idNegocio/ia/conversacion     historial de mensajes
//   POST /api/negocios/:idNegocio/ia/chat             hacer una pregunta
//
// Pasan por "autenticado" y "negocioPropio": solo el dueño del negocio.
// El servidor nunca deja que el navegador hable directo con el servicio de
// analisis (decision 0002) - siempre pasa por aca.

import { Router } from "express";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { negocioPropio } from "../../comun/middlewares/negocio-propio.js";
import { esquemaPreguntaChat } from "./ia.esquemas.js";
import {
  consultarCupo,
  obtenerHallazgos,
  obtenerHistorial,
  preguntarChat,
} from "./ia.servicio.js";

export const rutasIa = Router();

rutasIa.get(
  "/negocios/:idNegocio/ia/cupo",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await consultarCupo(req.usuario!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.get(
  "/negocios/:idNegocio/ia/hallazgos",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await obtenerHallazgos(req.negocio!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.get(
  "/negocios/:idNegocio/ia/conversacion",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await obtenerHistorial(req.negocio!.id, req.usuario!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.post(
  "/negocios/:idNegocio/ia/chat",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const { pregunta } = esquemaPreguntaChat.parse(req.body);
      const resultado = await preguntarChat(
        req.usuario!.id,
        req.negocio!.id,
        pregunta,
      );
      res.json(resultado);
    } catch (error) {
      next(error);
    }
  },
);
