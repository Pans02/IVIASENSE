// Guarda los archivos subidos en una carpeta local, organizados por negocio.
// En el Mes 5 esto se movera a almacenamiento en la nube.

import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { config } from "../../configuracion/entorno.js";

export function hashDe(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

/** Guarda el archivo y devuelve la ruta relativa donde quedo. */
export async function guardarArchivo(
  idNegocio: string,
  hash: string,
  extension: string,
  buffer: Buffer,
): Promise<string> {
  const rel = `${idNegocio}/${hash}${extension}`;
  const absoluto = resolve(config.carpetaAlmacenamiento, rel);
  await mkdir(dirname(absoluto), { recursive: true });
  await writeFile(absoluto, buffer);
  return rel;
}

/**
 * Borra el archivo del disco. El llamador debe haber comprobado antes que
 * ninguna otra fila de "archivos" sigue apuntando a la misma ubicacion: al
 * deduplicar por hash, subir dos veces el mismo contenido deja dos filas
 * distintas compartiendo un unico archivo fisico.
 */
export async function borrarArchivoFisico(ubicacionRelativa: string): Promise<void> {
  const absoluto = resolve(config.carpetaAlmacenamiento, ubicacionRelativa);
  await rm(absoluto, { force: true });
}

/** Borra toda la carpeta de archivos de un negocio (al eliminar el negocio). */
export async function borrarCarpetaNegocio(idNegocio: string): Promise<void> {
  const absoluto = resolve(config.carpetaAlmacenamiento, idNegocio);
  await rm(absoluto, { recursive: true, force: true });
}
