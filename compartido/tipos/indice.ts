// Tipos compartidos entre la web y el servidor.
// Tener una sola definicion evita que se desincronicen.

/** Rol general en la plataforma (para el futuro; por ahora todos "normal"). */
export type RolGeneral = "normal" | "soporte";

/** Estado de un proceso de fondo (limpieza de datos, prediccion, etc.). */
export type EstadoProceso = "pendiente" | "en_curso" | "completado" | "error";

/** Que describe cada fila del archivo: dinero que entra o que sale (Semana
 * 21) - confirmado por la persona antes de procesar, para no confundir un
 * archivo de gastos con uno de ventas (ver decisiones/0003 y proceso.py). */
export type TipoImportacion = "ventas" | "gastos";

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
  tipo: TipoImportacion;
}

/** Detalle de una importacion, con la vista previa del archivo. */
export interface ImportacionDetalle extends ImportacionResumen {
  columnas: string[];
  /** Primeras filas del archivo, tal cual llegaron. */
  muestra: string[][];
  observaciones: string | null;
  /** Sugerencia para preseleccionar en pantalla (Semana 22), a partir de
   * nombres de columna tipicos ("Centro de Costo", "Proveedor" -> gastos).
   * Nunca decide sola: la persona siempre confirma antes de procesar. */
  tipoSugerido: TipoImportacion;
}

// ---------------------------------------------------------------------------
//  Indicadores (motor de indicadores) — Mes 2, Semana 7
// ---------------------------------------------------------------------------

/** Una entrada del catalogo de indicadores disponibles para un negocio. */
export interface IndicadorCatalogo {
  nombre: string;
  descripcion: string;
}

/** Ingresos, costos, margen y ticket promedio de un periodo. */
export interface ResumenIndicadores {
  ingresos: number;
  costos: number;
  margen: number;
  margenPorcentaje: number;
  cantidad: number;
  numeroVentas: number;
  ticketPromedio: number;
}

/** Un punto de la serie mensual de tendencia. */
export interface PuntoTendencia {
  ano: number;
  mes: number;
  ingresos: number;
  costos: number;
  margen: number;
  cantidad: number;
  numeroVentas: number;
}

/**
 * Un punto de la serie SEMANAL de tendencia (Semana 16): la vista diaria ya
 * existia y la mensual tambien (arriba), pero faltaba el punto medio - una
 * caida de una semana puntual se diluye en el promedio del mes y no se ve
 * dia a dia sin mirar 7 numeros sueltos.
 */
export interface PuntoTendenciaSemanal {
  /** Lunes de esa semana (AAAA-MM-DD), como referencia para mostrarla. */
  inicioSemana: string;
  ingresos: number;
  costos: number;
  margen: number;
  cantidad: number;
  numeroVentas: number;
}

/** Un producto dentro del ranking de mas/menos vendidos. */
export interface ProductoIndicador {
  idProducto: string;
  nombre: string;
  cantidad: number;
  ingresos: number;
  margen: number;
  /** Ganancia por cada unidad vendida (margen / cantidad) - Semana 16.
   * Distinto de "margen": un producto puede tener mas margen total por
   * venderse mucho, aunque cada unidad deje poca ganancia (y viceversa). */
  margenUnitario: number;
}

/**
 * Concentracion de ingresos (regla 80/20): cuantos productos concentran la
 * mayor parte de lo vendido. Senal que no se lee directo en los datos: hace
 * falta ordenar y acumular para verla.
 */
export interface Concentracion {
  /** Cuantos productos distintos vendio el negocio en el periodo. */
  totalProductos: number;
  /** El numero minimo de productos (los de mas ingresos) que ya suman ese %. */
  numeroProductos: number;
  /** Porcentaje real de ingresos que representan esos "numeroProductos". */
  porcentajeIngresos: number;
  /** El detalle de esos productos, de mayor a menor ingreso. */
  productos: ProductoIndicador[];
}

/**
 * Ventas agregadas por dia de la semana (0=domingo..6=sabado, como
 * PostgreSQL EXTRACT(DOW)). Responde "que dia vendo mas/menos" - un patron
 * que no se ve fila a fila, solo agrupando por dia de semana.
 */
export interface VentasPorDiaSemana {
  diaSemana: number;
  ingresos: number;
  cantidad: number;
  numeroVentas: number;
}

/** Un producto que vendia y dejo de venderse hace tiempo. */
export interface ProductoEstancado {
  idProducto: string;
  nombre: string;
  /** Fecha de su ultima venta registrada (AAAA-MM-DD). */
  ultimaVenta: string;
  diasSinVenta: number;
  /** Umbral real que se uso para considerarlo estancado (Semana 23): no es
   * un numero fijo, se recalcula como una fraccion del periodo con datos -
   * ver FRACCION_ESTANCADO en indicadores.catalogo.ts. Mismo valor repetido
   * en cada fila de una misma respuesta. */
  umbralDias: number;
  /** Cuanto se vendio de el en total, antes de dejar de venderse. */
  cantidadHistorica: number;
}

/**
 * Ventas por sucursal/local. Solo tiene sentido si el archivo subido traia
 * esa columna (ver mapeo.OPCIONALES); si no, la lista viene vacia y la
 * interfaz simplemente no muestra este desglose.
 */
export interface VentasPorSucursal {
  idSucursal: string;
  nombre: string;
  numeroVentas: number;
  cantidad: number;
  ingresos: number;
  margen: number;
}

/** Ventas por medio de pago. Mismo caso opcional que VentasPorSucursal. */
export interface VentasPorMedioPago {
  idMedioPago: string;
  nombre: string;
  numeroVentas: number;
  cantidad: number;
  ingresos: number;
  margen: number;
}

// ---------------------------------------------------------------------------
// Chatbot de IA (Mes 3)
// ---------------------------------------------------------------------------

/** Un mensaje de la conversacion con el chatbot, ya guardado. */
export interface MensajeChat {
  id: string;
  autor: "usuario" | "ia";
  contenido: string;
  fecha: string;
}

/** Una conversacion (chat) con el asistente. Puede haber varias por
 * negocio, como distintos chats de Claude/ChatGPT — no un unico hilo de
 * por vida. El titulo se genera solo del inicio de la primera pregunta.
 * `idNegocio`/`nombreNegocio` (Semana 17 del rediseno): la barra lateral del
 * asistente lista las conversaciones de TODOS los negocios del usuario, asi
 * que cada una necesita decir a cual pertenece. */
export interface ResumenConversacion {
  id: string;
  titulo: string | null;
  fechaCreacion: string;
  fechaUltimoMensaje: string | null;
  idNegocio: string;
  nombreNegocio: string;
}

/** Cuantas preguntas de IA lleva usadas hoy un usuario, del cupo diario
 * garantizado por persona (decision 0005-agentes-de-ia.md). */
export interface EstadoCupoIa {
  usadas: number;
  cupo: number;
  restantes: number;
}

/** Respuesta a una pregunta nueva del chatbot. */
export interface RespuestaChatIa {
  respuesta: string;
  cupo: EstadoCupoIa;
  idConversacion: string;
}

/** Un hallazgo generado automaticamente por el generador de hallazgos
 * (Semana 11): se dispara solo al procesar un archivo, no por una pregunta. */
export interface Hallazgo {
  titulo: string;
  texto: string;
}

// ---------------------------------------------------------------------------
// Sector del negocio (Semana 17 del rediseno)
// ---------------------------------------------------------------------------

/**
 * Lista cerrada de sectores. Vive aca (paquete compartido, no en
 * `aplicaciones/web/codigo/utilidades/chile.ts`) porque el servidor tambien
 * la necesita para validar el campo con un `z.enum` real - un solo lugar,
 * nunca dos listas que se puedan desincronizar.
 *
 * Es una lista cerrada a proposito (a diferencia de "rubro"): este campo
 * alimenta el benchmarking entre negocios (`comparar_sector`, decision
 * 0005), que agrupa por coincidencia exacta de texto - con texto libre,
 * "Comercio" y "comercio " nunca se agrupaban. Sin opcion "Otro": un cajon
 * de sastre mezclaria negocios sin nada en comun y le quitaria sentido a la
 * comparacion.
 */
export const SECTORES_NEGOCIO = [
  "Comercio",
  "Alimentacion y gastronomia",
  "Servicios profesionales",
  "Salud y bienestar",
  "Educacion",
  "Tecnologia",
  "Construccion y ferreteria",
  "Manufactura e industria",
  "Turismo y hoteleria",
  "Transporte y logistica",
  "Agricultura y agroindustria",
] as const;

export type SectorNegocio = (typeof SECTORES_NEGOCIO)[number];
