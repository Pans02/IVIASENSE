// Lee un archivo de Excel o CSV y devuelve sus columnas y filas como texto.
// No limpia ni transforma nada: eso es el ETL (Semana 6, servicio de analisis).
// El CSV se procesa como texto plano para conservar los valores tal cual
// (fechas, ceros a la izquierda, etc.); el Excel, con SheetJS.

import * as XLSX from "xlsx";

export interface Tabla {
  columnas: string[];
  /** Filas de datos (sin la cabecera), cada una como lista de celdas texto. */
  filas: string[][];
  totalFilas: number;
}

/** Extensiones aceptadas. */
export const EXTENSIONES = [".csv", ".xlsx", ".xls"] as const;

/** Divide una linea de CSV respetando comillas dobles. */
function partirLinea(linea: string, sep: string): string[] {
  const celdas: string[] = [];
  let actual = "";
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (entreComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        entreComillas = !entreComillas;
      }
    } else if (c === sep && !entreComillas) {
      celdas.push(actual);
      actual = "";
    } else {
      actual += c;
    }
  }
  celdas.push(actual);
  return celdas.map((s) => s.trim());
}

function leerCsv(texto: string): Tabla {
  const limpio = texto.replace(/^﻿/, ""); // quita el BOM
  const lineas = limpio
    .split(/\r\n|\r|\n/)
    .filter((l) => l.trim() !== "");
  if (lineas.length === 0) return { columnas: [], filas: [], totalFilas: 0 };

  // Delimitador: coma o punto y coma (Excel en es-CL suele usar ";").
  const primera = lineas[0] ?? "";
  const sep = primera.split(";").length > primera.split(",").length ? ";" : ",";

  const cabecera = partirLinea(primera, sep).map(
    (c, i) => c || `Columna ${i + 1}`,
  );
  const filas = lineas
    .slice(1)
    .map((l) => cabecera.map((_, i) => partirLinea(l, sep)[i] ?? ""));

  return { columnas: cabecera, filas, totalFilas: filas.length };
}

function leerExcel(buffer: Buffer): Tabla {
  const libro = XLSX.read(buffer, { type: "buffer", cellDates: false });
  const primera = libro.SheetNames[0];
  const hoja = primera ? libro.Sheets[primera] : undefined;
  if (!hoja) return { columnas: [], filas: [], totalFilas: 0 };

  const matriz = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(
    hoja,
    { header: 1, blankrows: false, defval: "", raw: false },
  );
  if (matriz.length === 0) return { columnas: [], filas: [], totalFilas: 0 };

  const cabecera = (matriz[0] ?? []).map(
    (c, i) => String(c ?? "").trim() || `Columna ${i + 1}`,
  );
  const filas = matriz
    .slice(1)
    .map((f) => cabecera.map((_, i) => String(f?.[i] ?? "")));

  return { columnas: cabecera, filas, totalFilas: filas.length };
}

// Firmas binarias (los primeros bytes) de cada formato aceptado.
const FIRMA_ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // .xlsx es un ZIP
const FIRMA_OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // .xls

/**
 * Comprueba que el CONTENIDO corresponda a la extension, para que un video,
 * PDF, Word, etc. renombrado a .csv/.xlsx/.xls no se acepte:
 *  - .xlsx: ZIP que contiene un libro de Excel (xl/workbook...). Un .docx o
 *    .pptx tambien es ZIP, pero no tiene esa entrada.
 *  - .xls: documento OLE de Office que contiene la hoja (Workbook o Book).
 *  - .csv: texto plano, sin bytes nulos (los binarios casi siempre los tienen).
 */
export function contenidoCoincide(buffer: Buffer, extension: string): boolean {
  const ext = extension.toLowerCase();
  if (ext === ".xlsx") {
    return (
      buffer.subarray(0, 4).equals(FIRMA_ZIP) &&
      buffer.includes("xl/workbook", 0, "latin1")
    );
  }
  if (ext === ".xls") {
    if (!buffer.subarray(0, 8).equals(FIRMA_OLE)) return false;
    // Los nombres de los flujos OLE se guardan en UTF-16.
    return (
      buffer.includes(Buffer.from("Workbook", "utf16le")) ||
      buffer.includes(Buffer.from("Book", "utf16le"))
    );
  }
  if (ext === ".csv") {
    if (buffer.length === 0) return false;
    const muestra = buffer.subarray(0, 64 * 1024);
    if (muestra.includes(0)) return false;
    if (muestra.subarray(0, 4).equals(FIRMA_ZIP)) return false;
    if (muestra.subarray(0, 8).equals(FIRMA_OLE)) return false;
    if (muestra.subarray(0, 5).toString("latin1") === "%PDF-") return false;
    return true;
  }
  return false;
}

export function leerTabla(buffer: Buffer, extension = ".csv"): Tabla {
  return extension.toLowerCase() === ".csv"
    ? leerCsv(buffer.toString("utf8"))
    : leerExcel(buffer);
}

/** Adivina, a lo bruto, el tipo de un valor (para la vista previa). */
export function tipoDe(valor: string): string {
  const v = valor.trim();
  if (v === "") return "vacio";
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(v) || /^-?\d+([.,]\d+)?$/.test(v)) {
    return "numero";
  }
  if (/^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$/.test(v)) return "fecha";
  return "texto";
}
