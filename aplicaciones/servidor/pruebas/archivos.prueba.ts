// Solo se aceptan hojas de calculo reales: un video, PDF, imagen o documento
// renombrado a .csv/.xlsx/.xls debe rechazarse por su contenido.

import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { contenidoCoincide } from "../codigo/modulos/importaciones/lectura.js";

function libro(tipo: "xlsx" | "xls"): Buffer {
  const hoja = XLSX.utils.aoa_to_sheet([
    ["fecha", "producto", "total"],
    ["2026-01-02", "Pan", 1500],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, hoja, "Ventas");
  return XLSX.write(wb, { type: "buffer", bookType: tipo }) as Buffer;
}

// Cabeceras reales de formatos que NO son planillas.
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 0x20]),
  Buffer.from("ftypisom"),
  Buffer.alloc(200, 7),
]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(100),
]);
const PDF = Buffer.from("%PDF-1.7\n1 0 obj << >> endobj\n");
// Un .docx es ZIP como el .xlsx, pero su contenido va en word/, no en xl/.
const DOCX = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.alloc(26),
  Buffer.from("word/document.xml"),
]);

describe("contenido de los archivos subidos", () => {
  it("acepta un .xlsx real", () => {
    expect(contenidoCoincide(libro("xlsx"), ".xlsx")).toBe(true);
  });

  it("acepta un .xls real", () => {
    expect(contenidoCoincide(libro("xls"), ".XLS")).toBe(true);
  });

  it("acepta un CSV de texto, con tildes y BOM", () => {
    const csv = Buffer.from("\uFEFFfecha;producto;total\n2026-01-02;Pañuelo;1500\n");
    expect(contenidoCoincide(csv, ".csv")).toBe(true);
  });

  it("rechaza un video renombrado a .xlsx, .xls o .csv", () => {
    for (const ext of [".xlsx", ".xls", ".csv"]) {
      expect(contenidoCoincide(MP4, ext)).toBe(false);
    }
  });

  it("rechaza imagen, PDF y Word con extension de planilla", () => {
    expect(contenidoCoincide(PNG, ".csv")).toBe(false);
    expect(contenidoCoincide(PDF, ".csv")).toBe(false);
    expect(contenidoCoincide(DOCX, ".xlsx")).toBe(false);
  });

  it("rechaza un .xlsx con la extension cambiada a .csv", () => {
    expect(contenidoCoincide(libro("xlsx"), ".csv")).toBe(false);
  });

  it("rechaza un archivo vacio y extensiones no admitidas", () => {
    expect(contenidoCoincide(Buffer.alloc(0), ".csv")).toBe(false);
    expect(contenidoCoincide(Buffer.from("hola"), ".mp4")).toBe(false);
  });
});
