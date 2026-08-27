// Ruta de salud: sirve para comprobar que el servidor esta vivo.
// La usan Docker, la web y las pruebas.

import { Router } from "express";
import type { RespuestaEstado } from "@iviasense/tipos";

export const rutasEstado = Router();

rutasEstado.get("/estado", (_req, res) => {
  const respuesta: RespuestaEstado = {
    servicio: "servidor",
    estado: "ok",
    version: "0.1.0",
    fechaHora: new Date().toISOString(),
  };
  res.json(respuesta);
});
