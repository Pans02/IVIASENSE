// Guarda los archivos subidos en una carpeta local, organizados por negocio.
// En el Mes 5 esto se movera a almacenamiento en la nube.

import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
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
