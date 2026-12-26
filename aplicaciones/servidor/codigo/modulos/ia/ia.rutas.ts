// Rutas del chatbot de IA de un negocio (Mes 3, Semana 9-10 y 13).
//
//   GET    /api/ia/conversaciones                                todos los chats del usuario, de todos sus negocios
//   GET    /api/negocios/:idNegocio/ia/cupo                     cuantas preguntas quedan hoy
//   GET    /api/negocios/:idNegocio/ia/conversaciones           listar los chats del negocio
//   POST   /api/negocios/:idNegocio/ia/conversaciones           crear un chat nuevo (vacio)
//   DELETE /api/negocios/:idNegocio/ia/conversaciones/:id       borrar un chat
//   GET    /api/negocios/:idNegocio/ia/conversaciones/:id       historial de mensajes de ese chat
//   POST   /api/negocios/:idNegocio/ia/chat                     hacer una pregunta (en un chat existente o uno nuevo)
//
// Las rutas bajo /negocios/:idNegocio pasan por "autenticado" y
// "negocioPropio": solo el dueño del negocio. La ruta /ia/conversaciones
// (sin negocio) solo pasa por "autenticado" - lista de varios negocios a la
// vez, para la barra lateral del asistente (Semana 17 del rediseno).
// El servidor nunca deja que el navegador hable directo con el servicio de
// analisis (decision 0002) - siempre pasa por aca.
//
// Puede haber varias conversaciones por negocio (como distintos chats de
// Claude/ChatGPT) - no un unico hilo de por vida. La persona elige cuando
// empezar una nueva.

import { Router } from "express";
import { autenticado } from "../../comun/middlewares/autenticado.js";
import { negocioPropio } from "../../comun/middlewares/negocio-propio.js";
import { limitePorIp } from "../../comun/middlewares/limite-peticiones.js";
import { esquemaPreguntaChat } from "./ia.esquemas.js";
import {
  consultarCupo,
  crearConversacion,
  eliminarConversacion,
  listarConversaciones,
  listarConversacionesDeUsuario,
  obtenerHallazgos,
  obtenerHistorial,
  preguntarChat,
} from "./ia.servicio.js";

export const rutasIa = Router();

rutasIa.get("/ia/conversaciones", autenticado, async (req, res, next) => {
  try {
    res.json(await listarConversacionesDeUsuario(req.usuario!.id));
  } catch (error) {
    next(error);
  }
});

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
  "/negocios/:idNegocio/ia/conversaciones",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(await listarConversaciones(req.negocio!.id, req.usuario!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.post(
  "/negocios/:idNegocio/ia/conversaciones",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.status(201).json(await crearConversacion(req.negocio!.id, req.usuario!.id));
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.get(
  "/negocios/:idNegocio/ia/conversaciones/:idConversacion",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      res.json(
        await obtenerHistorial(
          req.negocio!.id,
          req.usuario!.id,
          req.params.idConversacion!,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);

rutasIa.delete(
  "/negocios/:idNegocio/ia/conversaciones/:idConversacion",
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      await eliminarConversacion(
        req.negocio!.id,
        req.usuario!.id,
        req.params.idConversacion!,
      );
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);

// Ademas del cupo diario (8 preguntas por persona), un tope de 10 mensajes
// por minuto: frena a quien mande pedidos en rafaga.
const limiteChat = limitePorIp({ maximo: 10, ventanaSegundos: 60 });

rutasIa.post(
  "/negocios/:idNegocio/ia/chat",
  limiteChat,
  autenticado,
  negocioPropio,
  async (req, res, next) => {
    try {
      const { pregunta, idConversacion } = esquemaPreguntaChat.parse(req.body);
      const resultado = await preguntarChat(
        req.usuario!.id,
        req.negocio!.id,
        pregunta,
        idConversacion,
      );
      res.json(resultado);
    } catch (error) {
      next(error);
    }
  },
);
