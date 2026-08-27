// Pequeno ayudante para llamar a la API del servidor.
// Centraliza la URL base y el manejo de errores.

import type { ErrorApi } from "@iviasense/tipos";

const BASE = "/api";

export async function pedir<T>(
  ruta: string,
  opciones: RequestInit = {},
): Promise<T> {
  const respuesta = await fetch(`${BASE}${ruta}`, {
    headers: { "Content-Type": "application/json", ...opciones.headers },
    credentials: "include",
    ...opciones,
  });

  const cuerpo = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    const error = (cuerpo as ErrorApi | null)?.error;
    throw new Error(error?.mensaje ?? `Error ${respuesta.status}`);
  }

  return cuerpo as T;
}
