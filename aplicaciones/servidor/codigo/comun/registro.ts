// Registro de eventos (logs). En desarrollo se ve con colores y legible;
// en produccion sale en formato JSON para poder analizarlo.

import pino from "pino";
import { config } from "../configuracion/entorno.js";

export const registro = pino({
  level: config.esProduccion ? "info" : "debug",
  transport: config.esProduccion
    ? undefined
    : {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "HH:MM:ss" },
      },
});
