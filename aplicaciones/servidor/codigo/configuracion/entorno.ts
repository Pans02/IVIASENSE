// Lee y valida las variables de entorno una sola vez, al arrancar.
// Si falta algo obligatorio, el servidor no arranca y avisa claramente.

import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as cargarEnv } from "dotenv";
import { z } from "zod";

// El archivo .env vive en la raiz del repositorio.
// (codigo/configuracion -> codigo -> servidor -> aplicaciones -> raiz)
const aqui = dirname(fileURLToPath(import.meta.url));
const raizRepo = resolve(aqui, "../../../..");
cargarEnv({ path: resolve(raizRepo, ".env") });

// Direccion de produccion del proyecto en Vercel (ej. "iviasense.vercel.app").
// Vercel la entrega sola en cada funcion; en local no existe. Sirve para no
// tener que escribir a mano ORIGENES_PERMITIDOS ni ANALISIS_URL al desplegar.
const dominioVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

const esquema = z.object({
  ENTORNO: z
    .enum(["desarrollo", "pruebas", "produccion"])
    .default("desarrollo"),
  SERVIDOR_PUERTO: z.coerce.number().int().positive().default(4000),

  // Se usara al conectar Prisma (Semana 3). Opcional por ahora.
  DATABASE_URL: z.string().optional(),

  // Origenes del navegador permitidos, separados por coma. En Vercel, si no
  // se indica, se usa la direccion de produccion del proyecto (abajo).
  ORIGENES_PERMITIDOS: z.string().optional(),

  // Secretos de sesion. Obligatorios fuera de desarrollo.
  CLAVE_TOKEN_ACCESO: z.string().optional(),
  CLAVE_TOKEN_REFRESCO: z.string().optional(),

  // Servicio de analisis (Python).
  // En Vercel el analisis es otra funcion del mismo proyecto (vercel.json).
  ANALISIS_URL: z.string().optional(),
  TOKEN_ENTRE_SERVICIOS: z.string().optional(),

  // Poner en "true" solo si el servidor esta detras de un proxy de confianza
  // (nginx, balanceador). Entonces se hace caso a X-Forwarded-For para la IP.
  CONFIAR_EN_PROXY: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),

  // Carpeta local donde se guardan los archivos subidos y tamano maximo (MB).
  CARPETA_ALMACENAMIENTO: z.string().default("./almacenamiento"),
  MAX_ARCHIVO_MB: z.coerce.number().int().positive().default(10),

  // Almacenamiento en la nube (Supabase Storage), para el despliegue en
  // Vercel, donde no hay un disco compartido entre el servidor y el
  // servicio de analisis. Si SUPABASE_URL esta vacia, se usa la carpeta
  // local de arriba (desarrollo). La clave es la "service_role": solo vive
  // en el servidor, nunca llega al navegador.
  SUPABASE_URL: z.string().optional(),
  SUPABASE_CLAVE_SERVICIO: z.string().optional(),
  SUPABASE_BUCKET: z.string().default("archivos"),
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
const esDesarrollo = datos.ENTORNO === "desarrollo";
const esProduccion = datos.ENTORNO === "produccion";

// Un secreto es "fuerte" si tiene al menos 32 caracteres y no es uno de los
// valores de ejemplo de .env.ejemplo.
function secretoFuerte(valor: string | undefined): boolean {
  if (!valor || valor.length < 32) return false;
  const v = valor.toLowerCase();
  return !v.startsWith("cambiar") && !v.startsWith("desarrollo-inseguro");
}

// Estos tres secretos protegen la firma de los tokens de sesion y la llamada
// entre el servidor y el servicio de analisis. Con valores debiles o de
// ejemplo, cualquiera podria falsificar un token de acceso.
const claveTokenAcceso = datos.CLAVE_TOKEN_ACCESO ?? "";
const claveTokenRefresco = datos.CLAVE_TOKEN_REFRESCO ?? "";
const tokenEntreServicios = datos.TOKEN_ENTRE_SERVICIOS ?? "";

const secretos: Record<string, string> = {
  CLAVE_TOKEN_ACCESO: claveTokenAcceso,
  CLAVE_TOKEN_REFRESCO: claveTokenRefresco,
  TOKEN_ENTRE_SERVICIOS: tokenEntreServicios,
};
const debiles = Object.keys(secretos).filter((k) => !secretoFuerte(secretos[k]));

if (debiles.length > 0) {
  const mensaje =
    `secretos ausentes o debiles (minimo 32 caracteres aleatorios): ` +
    `${debiles.join(", ")}. Genera cada uno con:  ` +
    `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`;
  if (esProduccion) {
    console.error("No se arranca en produccion por " + mensaje);
    process.exit(1);
  }
  console.warn("Aviso de seguridad: " + mensaje);
}

export const config = {
  entorno: datos.ENTORNO,
  esProduccion: datos.ENTORNO === "produccion",
  esDesarrollo,
  puerto: datos.SERVIDOR_PUERTO,
  urlBaseDeDatos: datos.DATABASE_URL,
  // Vacias o ausentes: en Vercel, la direccion de produccion del proyecto;
  // en local, los puertos de siempre.
  origenesPermitidos: (
    datos.ORIGENES_PERMITIDOS ||
    (dominioVercel ? `https://${dominioVercel}` : "http://localhost:5173")
  )
    .split(",")
    .map((o) => o.trim()),
  claveTokenAcceso: claveTokenAcceso || "desarrollo-inseguro-acceso",
  claveTokenRefresco: claveTokenRefresco || "desarrollo-inseguro-refresco",
  // En Vercel el analisis es OTRO proyecto (aplicaciones/analisis/vercel.json),
  // con su propia direccion: ahi ANALISIS_URL es obligatoria.
  analisisUrl: (datos.ANALISIS_URL || "http://localhost:8000").replace(/\/+$/, ""),
  tokenEntreServicios: datos.TOKEN_ENTRE_SERVICIOS,
  confiarEnProxy: datos.CONFIAR_EN_PROXY,
  // Si la ruta es relativa, se resuelve desde la raiz del repo, para que el
  // servicio de analisis (Python) lea los archivos de la misma carpeta.
  carpetaAlmacenamiento: isAbsolute(datos.CARPETA_ALMACENAMIENTO)
    ? datos.CARPETA_ALMACENAMIENTO
    : resolve(raizRepo, datos.CARPETA_ALMACENAMIENTO),
  maxArchivoBytes: datos.MAX_ARCHIVO_MB * 1024 * 1024,
  supabase: datos.SUPABASE_URL
    ? {
        url: datos.SUPABASE_URL.replace(/\/+$/, ""),
        claveServicio: datos.SUPABASE_CLAVE_SERVICIO ?? "",
        bucket: datos.SUPABASE_BUCKET,
      }
    : null,

  // --- Sesiones ---
  // El token de acceso dura poco; el de refresco, semanas. Al caducar el de
  // acceso, la web pide uno nuevo con el de refresco (cookie).
  duracionTokenAccesoSegundos: 15 * 60,
  duracionTokenRefrescoDias: 30,

  // --- Limite de intentos de inicio de sesion ---
  maxIntentosLogin: 5,
  ventanaIntentosMinutos: 15,
  bloqueoLoginMinutos: 15,
} as const;
