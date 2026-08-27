// Tipos compartidos entre la web y el servidor.
// Tener una sola definicion evita que se desincronicen.

/** Rol de una persona dentro de un negocio concreto. */
export type RolNegocio = "administrador" | "consulta";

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

/** Datos publicos de una persona. Nunca incluye la clave. */
export interface UsuarioPublico {
  id: string;
  nombre: string;
  correo: string;
  rolGeneral: RolGeneral;
}

/** Un negocio al que la persona tiene acceso, con su rol en el. */
export interface NegocioConRol {
  id: string;
  nombre: string;
  sector: string | null;
  descripcion: string | null;
  rolEnNegocio: RolNegocio;
}

/** Respuesta al registrarse o iniciar sesion. */
export interface RespuestaAcceso {
  usuario: UsuarioPublico;
  /** Token de acceso (corto). Se envia en la cabecera Authorization. */
  tokenAcceso: string;
  /** Segundos que dura el token de acceso. */
  duracionAcceso: number;
}

/** Respuesta de "quien soy": la persona y sus negocios. */
export interface RespuestaSesion {
  usuario: UsuarioPublico;
  negocios: NegocioConRol[];
}

/** Un miembro de un negocio (para la pantalla de gestion de usuarios). */
export interface MiembroNegocio {
  idUsuario: string;
  nombre: string;
  correo: string;
  rolEnNegocio: RolNegocio;
  fechaAsignacion: string;
}
