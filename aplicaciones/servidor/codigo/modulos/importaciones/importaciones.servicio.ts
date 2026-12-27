// Carga de archivos de un negocio. Semana 5 del Mes 2:
//   subir -> validar -> guardar en disco -> registrar Archivo + Importacion
//   -> detectar columnas -> volcar una muestra a datos_en_bruto.
// La limpieza y el volcado al modelo analitico son la Semana 6 (servicio Python).

import { extname } from "node:path";
import type {
  ImportacionDetalle,
  ImportacionResumen,
} from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { config } from "../../configuracion/entorno.js";
import { ErrorDatosInvalidos, ErrorNoEncontrado } from "../../comun/errores.js";
import {
  borrarArchivoFisico,
  guardarArchivo,
  hashDe,
  leerArchivo,
} from "./almacenamiento.js";
import { contenidoCoincide, EXTENSIONES, leerTabla, tipoDe } from "./lectura.js";

const FILAS_EN_BRUTO = 200; // cuantas filas se guardan como muestra
const FILAS_VISTA_PREVIA = 50;

interface ArchivoSubido {
  nombreOriginal: string;
  tamano: number;
  buffer: Buffer;
}

// Preseleccion del tipo de archivo (Semana 22): induce la respuesta mas
// probable a partir de nombres de columna tipicos de un export contable
// ("Centro de Costo", "N Documento", "Proveedor"), pero NUNCA decide sola -
// ResultadoImportacion.tsx siempre pide confirmar antes de procesar. Se
// prefiere esto a adivinar en silencio: la misma palabra ("Servicio de
// contador") puede ser un gasto o una venta real segun el negocio, y
// equivocarse aca infla ingresos/margen con dinero que en realidad salio
// del negocio (bug real, ver decisiones/0003 y proceso.py _transformar).
const SENALES_GASTO = [
  "centro de costo",
  "cost center",
  "n documento",
  "n° documento",
  "nro documento",
  "numero documento",
  "folio",
  "proveedor",
  "supplier",
  "orden de compra",
  "purchase order",
];
const SENALES_VENTA = ["cliente", "customer", "sku", "codigo producto", "product code"];

function normalizarNombreColumna(col: string): string {
  return col
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sugerirTipoImportacion(columnas: string[]): "ventas" | "gastos" {
  const normalizadas = columnas.map(normalizarNombreColumna);
  const tieneSenalGasto = normalizadas.some((c) =>
    SENALES_GASTO.some((s) => c.includes(s)),
  );
  const tieneSenalVenta = normalizadas.some((c) =>
    SENALES_VENTA.some((s) => c.includes(s)),
  );
  // Ante la duda (ninguna senal, o ambas a la vez), "ventas" sigue siendo el
  // caso mas comun - la sugerencia solo cambia con una senal de gasto clara
  // y sin ninguna senal de venta que la contradiga.
  return tieneSenalGasto && !tieneSenalVenta ? "gastos" : "ventas";
}

function aResumen(i: {
  id: string;
  estado: string;
  fechaInicio: Date;
  registrosTotales: number;
  registrosValidos: number;
  registrosError: number;
  procesado: boolean;
  tipo: string;
  archivo: { nombre: string; formato: string; tamano: number };
}): ImportacionResumen {
  return {
    id: i.id,
    archivo: i.archivo.nombre,
    formato: i.archivo.formato,
    tamano: i.archivo.tamano,
    estado: i.estado as ImportacionResumen["estado"],
    fechaInicio: i.fechaInicio.toISOString(),
    registrosTotales: i.registrosTotales,
    registrosValidos: i.registrosValidos,
    registrosError: i.registrosError,
    procesado: i.procesado,
    tipo: i.tipo as ImportacionResumen["tipo"],
  };
}

export async function crearImportacion(
  idNegocio: string,
  archivo: ArchivoSubido,
): Promise<ImportacionDetalle> {
  const extension = extname(archivo.nombreOriginal).toLowerCase();
  if (!EXTENSIONES.includes(extension as (typeof EXTENSIONES)[number])) {
    throw new ErrorDatosInvalidos(
      "Formato no admitido. Sube un archivo .csv, .xlsx o .xls.",
    );
  }
  if (!contenidoCoincide(archivo.buffer, extension)) {
    throw new ErrorDatosInvalidos(
      "El contenido del archivo no es una hoja de cálculo válida. Sube un " +
        "archivo .csv, .xlsx o .xls exportado desde Excel u otra planilla.",
    );
  }

  const hash = hashDe(archivo.buffer);

  // Mismo contenido ya subido a este negocio (Semana 21): sin este control,
  // subir el mismo archivo dos veces (por error, o sin recordar que ya se
  // habia cargado) duplicaba cada venta en el panel - los indicadores no
  // tienen forma de saber que dos importaciones distintas describen las
  // mismas ventas. Se compara el CONTENIDO (hash), no el nombre: un archivo
  // real puede reusar el mismo nombre cada mes con datos nuevos, y eso si
  // debe poder subirse.
  const archivoIgual = await prisma.archivo.findFirst({
    where: { idNegocio, hash },
    select: { nombre: true, fechaCarga: true },
  });
  if (archivoIgual) {
    throw new ErrorDatosInvalidos(
      `Ya subiste este mismo archivo antes ("${archivoIgual.nombre}", el ` +
        `${archivoIgual.fechaCarga.toLocaleDateString("es-CL")}). Si quieres ` +
        "cargarlo de nuevo, primero elimina esa importación.",
    );
  }

  const ubicacion = await guardarArchivo(
    idNegocio,
    hash,
    extension,
    archivo.buffer,
  );

  const filaArchivo = await prisma.archivo.create({
    data: {
      idNegocio,
      nombre: archivo.nombreOriginal,
      formato: extension.replace(".", ""),
      tamano: archivo.tamano || archivo.buffer.length,
      ubicacion,
      hash,
    },
  });

  const importacion = await prisma.importacion.create({
    data: { idArchivo: filaArchivo.id, estado: "en_curso" },
  });

  // --- leer y validar el contenido ---
  try {
    const tabla = leerTabla(archivo.buffer, extension);
    const columnas = tabla.columnas;

    if (columnas.length === 0 || tabla.totalFilas === 0) {
      throw new Error("El archivo no tiene columnas o no tiene filas de datos.");
    }

    // Volcado de una muestra a datos_en_bruto (staging para el ETL).
    const enBruto = tabla.filas
      .slice(0, FILAS_EN_BRUTO)
      .flatMap((fila, iFila) =>
        columnas.map((col, iCol) => ({
          idImportacion: importacion.id,
          fila: iFila + 1,
          columna: col,
          valorOriginal: fila[iCol] ?? "",
          tipoDetectado: tipoDe(fila[iCol] ?? ""),
        })),
      );
    if (enBruto.length > 0) {
      await prisma.datoEnBruto.createMany({ data: enBruto });
    }

    await prisma.importacion.update({
      where: { id: importacion.id },
      data: {
        estado: "completado",
        fechaFin: new Date(),
        registrosTotales: tabla.totalFilas,
        registrosValidos: tabla.totalFilas,
        observaciones: `${columnas.length} columnas detectadas. Falta procesar y cargar los datos.`,
      },
    });
    await prisma.archivo.update({
      where: { id: filaArchivo.id },
      data: { estado: "procesado" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error al leer el archivo";
    await prisma.importacion.update({
      where: { id: importacion.id },
      data: { estado: "error", fechaFin: new Date(), observaciones: msg },
    });
    await prisma.archivo.update({
      where: { id: filaArchivo.id },
      data: { estado: "error" },
    });
  }

  return obtenerImportacion(idNegocio, importacion.id);
}

/** Llama al servicio de analisis (Python) para limpiar y cargar la importacion.
 *
 * `tipo` distingue un archivo de ventas (dinero que entra) de uno de gastos
 * o compras (dinero que sale) - Semana 21. Se confirma en pantalla, en
 * ResultadoImportacion.tsx, justo antes de procesar: por defecto "ventas"
 * (el caso mas comun), pero un archivo de gastos cargado como venta inflaba
 * ingresos y margen con dinero que en realidad salio del negocio (bug real,
 * encontrado con un archivo real de una PYME). Se guarda ANTES de llamar a
 * analisis (no se manda solo por HTTP) porque analisis ya lee el resto de
 * los datos de la importacion directo de la base de datos - un solo lugar
 * de verdad, no dos copias del mismo dato pudiendo desincronizarse. */
export async function procesarImportacion(
  idNegocio: string,
  id: string,
  tipo: "ventas" | "gastos",
): Promise<ImportacionDetalle> {
  const imp = await prisma.importacion.findFirst({
    where: { id, archivo: { idNegocio } },
    select: { id: true, estado: true, procesado: true },
  });
  if (!imp) throw new ErrorNoEncontrado("Importacion no encontrada");
  if (imp.procesado) return obtenerImportacion(idNegocio, id);
  if (imp.estado !== "completado") {
    throw new ErrorDatosInvalidos("El archivo no se leyo correctamente");
  }

  await prisma.importacion.update({ where: { id }, data: { tipo } });

  let respuesta: Response;
  try {
    respuesta = await fetch(`${config.analisisUrl}/etl/ejecutar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Token-Servicios": config.tokenEntreServicios ?? "",
      },
      body: JSON.stringify({ id_importacion: id }),
    });
  } catch {
    throw new ErrorDatosInvalidos(
      "No se pudo contactar con el servicio de analisis. ¿Esta arrancado?",
    );
  }

  if (!respuesta.ok) {
    throw new ErrorDatosInvalidos(
      `El servicio de analisis respondio ${respuesta.status}`,
    );
  }

  return obtenerImportacion(idNegocio, id);
}

/**
 * Elimina una importacion por completo: el archivo, la importacion y los
 * datos en bruto (cascada de Prisma), y las ventas que ese archivo cargo al
 * panel (analitica.fact_ventas, filtradas por idImportacion). Es permanente:
 * la ruta exige una confirmacion explicita del cliente antes de llamar aqui.
 */
export async function eliminarImportacion(
  idNegocio: string,
  id: string,
): Promise<void> {
  const imp = await prisma.importacion.findFirst({
    where: { id, archivo: { idNegocio } },
    select: { idArchivo: true, archivo: { select: { ubicacion: true } } },
  });
  if (!imp) throw new ErrorNoEncontrado("Importacion no encontrada");

  await prisma.$transaction([
    prisma.factVenta.deleteMany({ where: { idNegocio, idImportacion: id } }),
    // Cascada (schema.prisma): borrar el archivo borra la importacion y sus
    // datos_en_bruto.
    prisma.archivo.delete({ where: { id: imp.idArchivo } }),
  ]);

  // El guardado deduplica por hash: si otra importacion del negocio sigue
  // apuntando a la misma ruta fisica, no se borra el archivo del disco.
  const otraReferencia = await prisma.archivo.findFirst({
    where: { idNegocio, ubicacion: imp.archivo.ubicacion },
    select: { id: true },
  });
  if (!otraReferencia) {
    await borrarArchivoFisico(imp.archivo.ubicacion).catch(() => undefined);
  }
}

export async function listarImportaciones(
  idNegocio: string,
): Promise<ImportacionResumen[]> {
  const filas = await prisma.importacion.findMany({
    where: { archivo: { idNegocio } },
    include: { archivo: { select: { nombre: true, formato: true, tamano: true } } },
    orderBy: { fechaInicio: "desc" },
  });
  return filas.map(aResumen);
}

export async function obtenerImportacion(
  idNegocio: string,
  id: string,
): Promise<ImportacionDetalle> {
  const imp = await prisma.importacion.findFirst({
    where: { id, archivo: { idNegocio } },
    include: { archivo: true },
  });
  if (!imp) throw new ErrorNoEncontrado("Importacion no encontrada");

  // Vista previa: se relee el archivo del disco (no se toca datos_en_bruto).
  let columnas: string[] = [];
  let muestra: string[][] = [];
  try {
    const buffer = await leerArchivo(imp.archivo.ubicacion);
    const tabla = leerTabla(buffer, `.${imp.archivo.formato}`);
    columnas = tabla.columnas;
    muestra = tabla.filas.slice(0, FILAS_VISTA_PREVIA);
  } catch {
    /* el archivo pudo borrarse; se devuelve sin vista previa */
  }

  return {
    ...aResumen(imp),
    columnas,
    muestra,
    observaciones: imp.observaciones,
    // Solo una sugerencia para preseleccionar en la pantalla (Semana 22) -
    // ResultadoImportacion.tsx sigue pidiendo confirmar antes de procesar.
    tipoSugerido: columnas.length > 0 ? sugerirTipoImportacion(columnas) : "ventas",
  };
}
