// Registro de eventos (logs). En desarrollo se ve con colores y legible;
// en produccion sale en formato JSON para poder analizarlo.
//
// "redact" borra datos sensibles antes de escribir cualquier linea: cabeceras
// de autenticacion, cookies y campos de contrasena/codigo. Asi un token nunca
// queda guardado en los logs (que suelen tener mas lectores que la base).

import pino from "pino";
import { config } from "../configuracion/entorno.js";

const CAMPOS_OCULTOS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'req.body.clave',
  'req.body.claveActual',
  'req.body.claveNueva',
  'req.body.codigo',
  'req.body.codigo2fa',
  '*.claveHash',
  '*.mfaSecreto',
  '*.tokenAcceso',
  '*.tokenRefresco',
];

export const registro = pino({
  level: config.esProduccion ? "info" : "debug",
  redact: { paths: CAMPOS_OCULTOS, remove: true },
  transport: config.esProduccion
    ? undefined
    : {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "HH:MM:ss" },
      },
});
