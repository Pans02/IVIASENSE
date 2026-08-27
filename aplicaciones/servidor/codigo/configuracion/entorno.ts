// Lee y valida las variables de entorno una sola vez, al arrancar.
// Si falta algo obligatorio, el servidor no arranca y avisa claramente.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as cargarEnv } from "dotenv";
import { z } from "zod";

// El archivo .env vive en la raiz del repositorio.
// (codigo/configuracion -> codigo -> servidor -> aplicaciones -> raiz)
const aqui = dirname(fileURLToPath(import.meta.url));
cargarEnv({ path: resolve(aqui, "../../../../.env") });

const esquema = z.object({
  ENTORNO: z
    .enum(["desarrollo", "pruebas", "produccion"])
    .default("desarrollo"),
  SERVIDOR_PUERTO: z.coerce.number().int().positive().default(4000),

  // Se usara al conectar Prisma (Semana 3). Opcional por ahora.
  DATABASE_URL: z.string().optional(),

  // Origenes del navegador permitidos, separados por coma.
  ORIGENES_PERMITIDOS: z
    .string()
    .default("http://localhost:5173"),

  // Secretos de sesion. Obligatorios fuera de desarrollo.
  CLAVE_TOKEN_ACCESO: z.string().optional(),
  CLAVE_TOKEN_REFRESCO: z.string().optional(),

  // Servicio de analisis (Python).
  ANALISIS_URL: z.string().default("http://localhost:8000"),
  TOKEN_ENTRE_SERVICIOS: z.string().optional(),
});

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  console.error(
    "Variables de entorno invalidas:\n",
    resultado.error.flatten().fieldErrors,
  );
  process.exit(1);
}

const datos = resultado.data;

export const config = {
  entorno: datos.ENTORNO,
  esProduccion: datos.ENTORNO === "produccion",
  puerto: datos.SERVIDOR_PUERTO,
  urlBaseDeDatos: datos.DATABASE_URL,
  origenesPermitidos: datos.ORIGENES_PERMITIDOS.split(",").map((o) => o.trim()),
  claveTokenAcceso: datos.CLAVE_TOKEN_ACCESO,
  claveTokenRefresco: datos.CLAVE_TOKEN_REFRESCO,
  analisisUrl: datos.ANALISIS_URL,
  tokenEntreServicios: datos.TOKEN_ENTRE_SERVICIOS,
} as const;
