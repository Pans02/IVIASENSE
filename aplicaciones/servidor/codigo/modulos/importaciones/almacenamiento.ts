// Guarda los archivos subidos, organizados por negocio ("<idNegocio>/<hash>.<ext>").
//
// Dos lugares posibles, con la misma interfaz para el resto del servidor:
// - Carpeta local (desarrollo y Docker): servidor y analisis comparten disco.
// - Supabase Storage (despliegue en Vercel): ahi no hay un disco compartido
//   entre funciones, asi que el archivo se sube a un "bucket" privado y el
//   servicio de analisis lo descarga desde ahi con la misma ubicacion.
// Se usa Supabase solo si SUPABASE_URL esta configurada (ver entorno.ts).
// Se habla con su API REST directamente (fetch): no hace falta otra libreria.

import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { config } from "../../configuracion/entorno.js";

export function hashDe(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

// --- Supabase Storage -------------------------------------------------------

function cabecerasSupabase(extra: Record<string, string> = {}): Record<string, string> {
  const clave = config.supabase!.claveServicio;
  return { Authorization: `Bearer ${clave}`, apikey: clave, ...extra };
}

function urlObjeto(ubicacion: string): string {
  const { url, bucket } = config.supabase!;
  const ruta = ubicacion.split("/").map(encodeURIComponent).join("/");
  return `${url}/storage/v1/object/${bucket}/${ruta}`;
}

async function exigirOk(respuesta: Response, accion: string): Promise<void> {
  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(`Supabase Storage: no se pudo ${accion} (${respuesta.status}) ${detalle}`);
  }
}

async function borrarEnSupabase(ubicaciones: string[]): Promise<void> {
  if (ubicaciones.length === 0) return;
  const { url, bucket } = config.supabase!;
  const respuesta = await fetch(`${url}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: cabecerasSupabase({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: ubicaciones }),
  });
  await exigirOk(respuesta, "borrar archivos");
}

// --- Interfaz usada por el resto del servidor --------------------------------

/** Guarda el archivo y devuelve la ruta relativa donde quedo. */
export async function guardarArchivo(
  idNegocio: string,
  hash: string,
  extension: string,
  buffer: Buffer,
): Promise<string> {
  const rel = `${idNegocio}/${hash}${extension}`;
  if (config.supabase) {
    const respuesta = await fetch(urlObjeto(rel), {
      method: "POST",
      headers: cabecerasSupabase({
        "Content-Type": "application/octet-stream",
        // Mismo contenido = mismo hash = misma ubicacion: sobrescribir es seguro.
        "x-upsert": "true",
      }),
      body: new Uint8Array(buffer),
    });
    await exigirOk(respuesta, "guardar el archivo");
    return rel;
  }
  const absoluto = resolve(config.carpetaAlmacenamiento, rel);
  await mkdir(dirname(absoluto), { recursive: true });
  await writeFile(absoluto, buffer);
  return rel;
}

/** Lee un archivo guardado (para la vista previa). */
export async function leerArchivo(ubicacionRelativa: string): Promise<Buffer> {
  if (config.supabase) {
    const respuesta = await fetch(urlObjeto(ubicacionRelativa), {
      headers: cabecerasSupabase(),
    });
    await exigirOk(respuesta, "leer el archivo");
    return Buffer.from(await respuesta.arrayBuffer());
  }
  return readFile(resolve(config.carpetaAlmacenamiento, ubicacionRelativa));
}

/**
 * Borra el archivo. El llamador debe haber comprobado antes que ninguna otra
 * fila de "archivos" sigue apuntando a la misma ubicacion: al deduplicar por
 * hash, subir dos veces el mismo contenido deja dos filas distintas
 * compartiendo un unico archivo fisico.
 */
export async function borrarArchivoFisico(ubicacionRelativa: string): Promise<void> {
  if (config.supabase) {
    await borrarEnSupabase([ubicacionRelativa]);
    return;
  }
  const absoluto = resolve(config.carpetaAlmacenamiento, ubicacionRelativa);
  await rm(absoluto, { force: true });
}

/** Borra todos los archivos de un negocio (al eliminar el negocio). */
export async function borrarCarpetaNegocio(idNegocio: string): Promise<void> {
  if (config.supabase) {
    const { url, bucket } = config.supabase;
    const respuesta = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: cabecerasSupabase({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefix: idNegocio, limit: 1000 }),
    });
    await exigirOk(respuesta, "listar los archivos del negocio");
    const objetos = (await respuesta.json()) as { name: string }[];
    await borrarEnSupabase(objetos.map((o) => `${idNegocio}/${o.name}`));
    return;
  }
  const absoluto = resolve(config.carpetaAlmacenamiento, idNegocio);
  await rm(absoluto, { recursive: true, force: true });
}
