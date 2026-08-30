// Tipos compartidos entre la web y el servidor.
// Tener una sola definicion evita que se desincronicen.

/** Rol general en la plataforma (para el futuro; por ahora todos "normal"). */
export type RolGeneral = "normal" | "soporte";

/** Estado de un proceso de fondo (limpieza de datos, prediccion, etc.). */
export type EstadoProceso = "pendiente" | "en_curso" | "completado" | "error";

/** Respuesta de la ruta de salud del servicio. */
export interface RespuestaEstado {
  servicio: string;
  estado: "ok";
  version: string;
  fechaHora: string;
  baseDeDatos?: "conectada" | "sin conexion";
}

/** Resumen de datos (solo en desarrollo). Sirve para comprobar el extremo a extremo. */
export interface ResumenDatos {
  usuarios: number;
  negocios: number;
  diasEnCalendario: number;
  ventasDeEjemplo: number;
}

/** Forma comun de los errores que devuelve la API. */
export interface ErrorApi {
  error: {
    codigo: string;
    mensaje: string;
    detalles?: unknown;
  };
}

// ---------------------------------------------------------------------------
//  Acceso (registro, inicio y cierre de sesion) — Mes 1, Semana 4
// ---------------------------------------------------------------------------

/** Datos publicos de una persona. Nunca incluye la clave ni el secreto MFA. */
export interface UsuarioPublico {
  id: string;
  nombre: string;
  correo: string;
  rolGeneral: RolGeneral;
  /** Si tiene activada la verificacion en dos pasos. */
  mfaActivo: boolean;
  /** Datos de contacto opcionales. */
  telefono: string | null;
  direccion: string | null;
}

/** Datos para configurar la verificacion en dos pasos. */
export interface Datos2FA {
  /** Secreto en base32, para introducir a mano en la app de autenticacion. */
  secreto: string;
  /** URI otpauth:// para la app de autenticacion. */
  uri: string;
  /** Imagen QR (data URI) del mismo enlace. */
  qr: string;
}

/** Un negocio del que la persona es dueña. */
export interface NegocioResumen {
  id: string;
  nombre: string;
  sector: string | null;
  area: string | null;
  tamano: string | null;
  region: string | null;
  comuna: string | null;
  anioInicio: number | null;
  moneda: string;
  descripcion: string | null;
}

/** Campos que se pueden enviar al crear o editar un negocio. */
export interface DatosNegocio {
  nombre: string;
  sector?: string;
  area?: string;
  tamano?: string;
  region?: string;
  comuna?: string;
  anioInicio?: number;
  moneda?: string;
  descripcion?: string;
}

/** Respuesta al registrarse o iniciar sesion. */
export interface RespuestaAcceso {
  usuario: UsuarioPublico;
  /** Token de acceso (corto). Se envia en la cabecera Authorization. */
  tokenAcceso: string;
  /** Segundos que dura el token de acceso. */
  duracionAcceso: number;
}

/** El inicio de sesion pide el codigo de verificacion en dos pasos. */
export interface RespuestaRequiere2FA {
  requiere2fa: true;
}

/** Respuesta de "quien soy": la persona y sus negocios. */
export interface RespuestaSesion {
  usuario: UsuarioPublico;
  negocios: NegocioResumen[];
}

// ---------------------------------------------------------------------------
//  Importaciones (carga de archivos) — Mes 2, Semana 5
// ---------------------------------------------------------------------------

/** Una importacion en la lista. */
export interface ImportacionResumen {
  id: string;
  archivo: string;
  formato: string;
  tamano: number;
  estado: EstadoProceso;
  fechaInicio: string;
  registrosTotales: number;
  /** Filas cargadas al modelo analitico y filas descartadas por el ETL. */
  registrosValidos: number;
  registrosError: number;
  /** true si el ETL ya cargo los datos al panel. */
  procesado: boolean;
}

/** Detalle de una importacion, con la vista previa del archivo. */
export interface ImportacionDetalle extends ImportacionResumen {
  columnas: string[];
  /** Primeras filas del archivo, tal cual llegaron. */
  muestra: string[][];
  observaciones: string | null;
}
