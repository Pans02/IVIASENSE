// Arma la aplicacion Express con la seguridad y utilidades basicas.
// Se separa de "principal.ts" para poder usarla en las pruebas sin abrir un puerto.

import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { config } from "../configuracion/entorno.js";
import { registro } from "../comun/registro.js";
import {
  manejadorErrores,
  rutaNoEncontrada,
} from "../comun/manejador-errores.js";
import { rutasApi } from "./rutas.js";

export function crearServidor() {
  const app = express();

  // La IP del cliente (req.ip) solo hace caso a X-Forwarded-For si hay un
  // proxy de confianza. Por defecto no, para que nadie falsee su IP.
  app.set("trust proxy", config.confiarEnProxy ? 1 : false);

  // Cabeceras de seguridad (incluye una politica de contenido por defecto).
  app.use(helmet());

  // Solo se permiten peticiones desde los origenes de la lista blanca.
  app.use(
    cors({
      origin: config.origenesPermitidos,
      credentials: true,
    }),
  );

  // Lectura de JSON en el cuerpo de las peticiones (con limite de tamano).
  app.use(express.json({ limit: "1mb" }));

  // Lectura de cookies (token de refresco de sesion).
  app.use(cookieParser());

  // Registro de cada peticion.
  app.use(pinoHttp({ logger: registro }));

  // Rutas de la API.
  app.use("/api", rutasApi);

  // Ruta desconocida y manejador central de errores (siempre al final).
  app.use(rutaNoEncontrada);
  app.use(manejadorErrores);

  return app;
}
