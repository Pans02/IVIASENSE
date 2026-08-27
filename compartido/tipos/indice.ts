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
