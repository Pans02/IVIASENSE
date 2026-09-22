// Aqui se unen todas las rutas de la API bajo el prefijo /api.
// Cada modulo aporta su propio router.

import { Router } from "express";
import { rutasEstado } from "../modulos/estado/estado.rutas.js";
import { rutasAcceso } from "../modulos/acceso/acceso.rutas.js";
import { rutasNegocios } from "../modulos/negocios/negocios.rutas.js";
import { rutasImportaciones } from "../modulos/importaciones/importaciones.rutas.js";
import { rutasIndicadores } from "../modulos/indicadores/indicadores.rutas.js";
import { rutasIa } from "../modulos/ia/ia.rutas.js";

export const rutasApi = Router();

rutasApi.use(rutasEstado);
rutasApi.use(rutasAcceso); // registro, inicio y cierre de sesion
rutasApi.use(rutasNegocios); // crear/configurar negocios
rutasApi.use(rutasImportaciones); // subir archivos de un negocio
rutasApi.use(rutasIndicadores); // ingresos, margenes, productos, tendencias
rutasApi.use(rutasIa); // chatbot de IA (Mes 3)
