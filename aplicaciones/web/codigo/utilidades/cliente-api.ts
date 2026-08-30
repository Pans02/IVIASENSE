// Cliente para hablar con la API del servidor.
//
//   - Centraliza la URL base y el manejo de errores.
//   - Adjunta el token de acceso (que se guarda solo en memoria).
//   - Si el servidor responde 401, intenta renovar el token una vez con la
//     cookie de refresco y reintenta la peticion. Si tampoco funciona, avisa
//     para que la aplicacion lleve a la pantalla de inicio de sesion.

import type { ErrorApi, RespuestaAcceso } from "@iviasense/tipos";

const BASE = "/api";

let tokenAcceso: string | null = null;
let alPerderSesion: (() => void) | null = null;

export function establecerTokenAcceso(token: string | null): void {
  tokenAcceso = token;
}

export function tokenActual(): string | null {
  return tokenAcceso;
}

/** La aplicacion registra aqui que hacer cuando la sesion deja de ser valida. */
export function alCaducarSesion(fn: () => void): void {
  alPerderSesion = fn;
}

/** Error de red o del servidor, con el codigo que devuelve la API. */
export class ErrorPeticion extends Error {
  codigo: string;
  estado: number;
  constructor(mensaje: string, codigo: string, estado: number) {
    super(mensaje);
    this.name = "ErrorPeticion";
    this.codigo = codigo;
    this.estado = estado;
  }
}

async function lanzar(respuesta: Response): Promise<never> {
  const cuerpo = (await respuesta.json().catch(() => null)) as ErrorApi | null;
  throw new ErrorPeticion(
    cuerpo?.error?.mensaje ?? `Error ${respuesta.status}`,
    cuerpo?.error?.codigo ?? "error",
    respuesta.status,
  );
}

async function enviar(ruta: string, opciones: RequestInit): Promise<Response> {
  const esFormData =
    typeof FormData !== "undefined" && opciones.body instanceof FormData;

  // Con FormData el navegador pone el Content-Type (con el "boundary").
  const cabeceras: Record<string, string> = {
    ...(esFormData ? {} : { "Content-Type": "application/json" }),
    ...(opciones.headers as Record<string, string>),
  };
  if (tokenAcceso) cabeceras.Authorization = `Bearer ${tokenAcceso}`;

  return fetch(`${BASE}${ruta}`, {
    ...opciones,
    headers: cabeceras,
    credentials: "include",
  });
}

/** Pide una renovacion del token de acceso usando la cookie de refresco. */
async function renovar(): Promise<boolean> {
  try {
    const r = await fetch(`${BASE}/acceso/refresco`, {
      method: "POST",
      credentials: "include",
    });
    if (!r.ok) return false;
    const datos = (await r.json()) as RespuestaAcceso;
    tokenAcceso = datos.tokenAcceso;
    return true;
  } catch {
    return false;
  }
}

export async function pedir<T>(
  ruta: string,
  opciones: RequestInit = {},
): Promise<T> {
  let respuesta = await enviar(ruta, opciones);

  // Token caducado: intentar renovar una vez y reintentar.
  if (respuesta.status === 401 && !ruta.startsWith("/acceso/")) {
    if (await renovar()) {
      respuesta = await enviar(ruta, opciones);
    } else {
      tokenAcceso = null;
      alPerderSesion?.();
    }
  }

  if (respuesta.status === 204) return undefined as T;
  if (!respuesta.ok) await lanzar(respuesta);
  return (await respuesta.json()) as T;
}
