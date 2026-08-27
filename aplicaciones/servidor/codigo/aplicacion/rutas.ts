// Aqui se unen todas las rutas de la API bajo el prefijo /api.
// Cada modulo aporta su propio router.

import { Router } from "express";
import { rutasEstado } from "../modulos/estado/estado.rutas.js";

export const rutasApi = Router();

rutasApi.use(rutasEstado);

// Proximos modulos (Mes 1, Semana 4 en adelante):
// rutasApi.use(rutasAcceso);      // registro, inicio y cierre de sesion
// rutasApi.use(rutasNegocios);    // crear y configurar negocios
// rutasApi.use(rutasUsuarios);    // gestion de usuarios del negocio
