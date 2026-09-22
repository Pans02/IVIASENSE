// Errores conocidos de la aplicacion. Llevan un codigo corto y un estado HTTP,
// para que el manejador central pueda responder de forma consistente.

export class ErrorAplicacion extends Error {
  public readonly codigo: string;
  public readonly estadoHttp: number;
  public readonly detalles?: unknown;

  constructor(
    codigo: string,
    mensaje: string,
    estadoHttp = 400,
    detalles?: unknown,
  ) {
    super(mensaje);
    this.name = "ErrorAplicacion";
    this.codigo = codigo;
    this.estadoHttp = estadoHttp;
    this.detalles = detalles;
  }
}

export class ErrorNoAutenticado extends ErrorAplicacion {
  constructor(mensaje = "No autenticado") {
    super("no_autenticado", mensaje, 401);
  }
}

export class ErrorSinPermiso extends ErrorAplicacion {
  constructor(mensaje = "Sin permiso para esta accion") {
    super("sin_permiso", mensaje, 403);
  }
}

export class ErrorNoEncontrado extends ErrorAplicacion {
  constructor(mensaje = "Recurso no encontrado") {
    super("no_encontrado", mensaje, 404);
  }
}

export class ErrorDatosInvalidos extends ErrorAplicacion {
  constructor(mensaje = "Datos invalidos", detalles?: unknown) {
    super("datos_invalidos", mensaje, 422, detalles);
  }
}

export class ErrorConflicto extends ErrorAplicacion {
  constructor(mensaje = "El recurso ya existe") {
    super("conflicto", mensaje, 409);
  }
}

export class ErrorDemasiadosIntentos extends ErrorAplicacion {
  constructor(mensaje = "Demasiados intentos, espera unos minutos") {
    super("demasiados_intentos", mensaje, 429);
  }
}

/** Cupo diario de preguntas al asistente de IA agotado (decision 0005). */
export class ErrorCupoIaAgotado extends ErrorAplicacion {
  constructor(mensaje = "Alcanzaste el limite de preguntas de hoy") {
    super("cupo_ia_agotado", mensaje, 429);
  }
}

/** El inicio de sesion necesita ademas el codigo de verificacion en dos pasos. */
export class ErrorRequiere2FA extends ErrorAplicacion {
  constructor() {
    super("requiere_2fa", "Introduce el codigo de verificacion", 401);
  }
}
