// Catalogo de indicadores, con lista blanca de nombres: la API solo ejecuta
// los indicadores que estan aqui, nunca una consulta arbitraria del cliente.
// Se apoya en las vistas SQL de base-de-datos/vistas/ (decision 0003).
//
// Este catalogo es tambien el punto de partida de las herramientas que usara
// el agente de IA en el Mes 3: cada entrada ya tiene nombre, descripcion y
// parametros validados, listos para exponerse como "tool".

import { Prisma } from "@prisma/client";
import type { z } from "zod";
import type {
  Concentracion,
  ProductoEstancado,
  ProductoIndicador,
  PuntoTendencia,
  PuntoTendenciaSemanal,
  ResumenIndicadores,
  VentasPorDiaSemana,
  VentasPorMedioPago,
  VentasPorSucursal,
} from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import {
  esquemaParametrosEstancados,
  esquemaParametrosProductos,
  esquemaRangoFechas,
  type ParametrosEstancados,
  type ParametrosProductos,
  type RangoFechas,
} from "./indicadores.esquemas.js";

/**
 * Filtro comun (fechas + importacion), como fragmento SQL seguro
 * (parametrizado). Sin "idImportacion" el indicador queda global (todo el
 * negocio); con el, se ve solo lo que aporto ese archivo.
 */
function filtroFechas(rango: RangoFechas): Prisma.Sql {
  const partes: Prisma.Sql[] = [];
  if (rango.desde) partes.push(Prisma.sql`AND fecha >= ${rango.desde}::date`);
  if (rango.hasta) partes.push(Prisma.sql`AND fecha <= ${rango.hasta}::date`);
  if (rango.idImportacion) {
    partes.push(Prisma.sql`AND id_importacion = ${rango.idImportacion}`);
  }
  if (partes.length === 0) return Prisma.sql``;
  return Prisma.join(partes, " ");
}

function aNumero(valor: Prisma.Decimal | number | null): number {
  return valor === null ? 0 : Number(valor);
}

/** Ganancia por cada unidad vendida (Semana 16) - distinto del margen total:
 * un producto puede tener mucho margen total solo por venderse mucho, aunque
 * cada unidad deje poca ganancia (y al reves, un producto caro con pocas
 * ventas puede dejar la mejor ganancia por unidad de todo el catalogo). */
function calcularMargenUnitario(margen: number, cantidad: number): number {
  return cantidad > 0 ? margen / cantidad : 0;
}

async function resumen(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<ResumenIndicadores> {
  const filas = await prisma.$queryRaw<
    {
      ingresos: Prisma.Decimal | null;
      costos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
      cantidad: Prisma.Decimal | null;
      numero_ventas: bigint | null;
    }[]
  >(Prisma.sql`
    SELECT
      sum(ingresos) AS ingresos,
      sum(costos) AS costos,
      sum(margen) AS margen,
      sum(cantidad) AS cantidad,
      sum(numero_ventas) AS numero_ventas
    FROM analitica.vista_ventas_diaria
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
  `);

  const fila = filas[0];
  const ingresos = aNumero(fila?.ingresos ?? null);
  const costos = aNumero(fila?.costos ?? null);
  const margen = aNumero(fila?.margen ?? null);
  const cantidad = aNumero(fila?.cantidad ?? null);
  const numeroVentas = fila?.numero_ventas ? Number(fila.numero_ventas) : 0;

  return {
    ingresos,
    costos,
    margen,
    margenPorcentaje: ingresos > 0 ? (margen / ingresos) * 100 : 0,
    cantidad,
    numeroVentas,
    ticketPromedio: numeroVentas > 0 ? ingresos / numeroVentas : 0,
  };
}

async function tendencia(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<PuntoTendencia[]> {
  const filas = await prisma.$queryRaw<
    {
      ano: number;
      mes: number;
      ingresos: Prisma.Decimal | null;
      costos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
      cantidad: Prisma.Decimal | null;
      numero_ventas: bigint | null;
    }[]
  >(Prisma.sql`
    SELECT
      ano, mes,
      sum(ingresos) AS ingresos,
      sum(costos) AS costos,
      sum(margen) AS margen,
      sum(cantidad) AS cantidad,
      sum(numero_ventas) AS numero_ventas
    FROM analitica.vista_ventas_diaria
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY ano, mes
    ORDER BY ano, mes
  `);

  return filas.map((f) => ({
    ano: f.ano,
    mes: f.mes,
    ingresos: aNumero(f.ingresos),
    costos: aNumero(f.costos),
    margen: aNumero(f.margen),
    cantidad: aNumero(f.cantidad),
    numeroVentas: f.numero_ventas ? Number(f.numero_ventas) : 0,
  }));
}

/**
 * Serie SEMANAL de tendencia (Semana 16): ya existia la diaria (fila a fila
 * en el archivo) y la mensual (arriba) - faltaba el punto medio. Una caida
 * de una semana puntual se diluye en el promedio del mes, y verla dia a dia
 * exige mirar 7 numeros sueltos. Cada semana empieza el lunes (date_trunc de
 * Postgres), igual que el estandar ISO que usa Chile.
 */
async function tendenciaSemanal(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<PuntoTendenciaSemanal[]> {
  const filas = await prisma.$queryRaw<
    {
      inicio_semana: Date;
      ingresos: Prisma.Decimal | null;
      costos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
      cantidad: Prisma.Decimal | null;
      numero_ventas: bigint | null;
    }[]
  >(Prisma.sql`
    SELECT
      date_trunc('week', fecha)::date AS inicio_semana,
      sum(ingresos) AS ingresos,
      sum(costos) AS costos,
      sum(margen) AS margen,
      sum(cantidad) AS cantidad,
      sum(numero_ventas) AS numero_ventas
    FROM analitica.vista_ventas_diaria
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY inicio_semana
    ORDER BY inicio_semana
  `);

  return filas.map((f) => ({
    inicioSemana: f.inicio_semana.toISOString().slice(0, 10),
    ingresos: aNumero(f.ingresos),
    costos: aNumero(f.costos),
    margen: aNumero(f.margen),
    cantidad: aNumero(f.cantidad),
    numeroVentas: f.numero_ventas ? Number(f.numero_ventas) : 0,
  }));
}

/**
 * Ingresos por dia de la semana. No requiere ninguna columna nueva: sale de
 * agrupar por EXTRACT(DOW) la misma vista diaria. Responde "que dia vendo
 * mas/menos", algo que no se lee fila a fila en el archivo original.
 */
async function diaSemana(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<VentasPorDiaSemana[]> {
  const filas = await prisma.$queryRaw<
    {
      dia_semana: number;
      ingresos: Prisma.Decimal | null;
      cantidad: Prisma.Decimal | null;
      numero_ventas: bigint | null;
    }[]
  >(Prisma.sql`
    SELECT
      extract(dow from fecha)::int AS dia_semana,
      sum(ingresos) AS ingresos,
      sum(cantidad) AS cantidad,
      sum(numero_ventas) AS numero_ventas
    FROM analitica.vista_ventas_diaria
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY dia_semana
    ORDER BY dia_semana
  `);

  return filas.map((f) => ({
    diaSemana: f.dia_semana,
    ingresos: aNumero(f.ingresos),
    cantidad: aNumero(f.cantidad),
    numeroVentas: f.numero_ventas ? Number(f.numero_ventas) : 0,
  }));
}

// Lista blanca: unica forma de traducir el parametro "criterio" a una columna
// (o expresion) SQL real. Nunca se interpola el valor del cliente
// directamente. "margen_unitario" (Semana 16) responde una pregunta
// distinta de "margen": que producto deja mas ganancia POR UNIDAD, no en
// total (un producto puede ganar mucho en total solo por venderse mucho).
const COLUMNA_CRITERIO: Record<ParametrosProductos["criterio"], Prisma.Sql> = {
  cantidad: Prisma.sql`cantidad`,
  ingresos: Prisma.sql`ingresos`,
  margen: Prisma.sql`margen`,
  // Expresion, no un alias del SELECT (no existia uno para esto): ordena por
  // la ganancia por unidad calculada al vuelo con los mismos totales.
  margen_unitario: Prisma.sql`(sum(margen) / nullif(sum(cantidad), 0))`,
};

async function productos(
  idNegocio: string,
  parametros: ParametrosProductos,
): Promise<ProductoIndicador[]> {
  const columna = COLUMNA_CRITERIO[parametros.criterio];
  const direccion = parametros.direccion === "mas" ? Prisma.sql`DESC` : Prisma.sql`ASC`;

  const filas = await prisma.$queryRaw<
    {
      id_producto: string;
      nombre_producto: string;
      cantidad: Prisma.Decimal | null;
      ingresos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
    }[]
  >(Prisma.sql`
    SELECT
      id_producto,
      nombre_producto,
      sum(cantidad) AS cantidad,
      sum(ingresos) AS ingresos,
      sum(margen) AS margen
    FROM analitica.vista_ventas_producto
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY id_producto, nombre_producto
    ORDER BY ${columna} ${direccion}
    LIMIT ${parametros.limite}
  `);

  return filas.map((f) => {
    const cantidad = aNumero(f.cantidad);
    const margen = aNumero(f.margen);
    return {
      idProducto: f.id_producto,
      nombre: f.nombre_producto,
      cantidad,
      ingresos: aNumero(f.ingresos),
      margen,
      margenUnitario: calcularMargenUnitario(margen, cantidad),
    };
  });
}

/** Que fraccion de los ingresos hace falta acumular para hablar de "concentracion". */
const UMBRAL_CONCENTRACION = 0.8;

/**
 * Regla 80/20: el numero minimo de productos (ordenados de mayor a menor
 * ingreso) que ya suman el 80% de lo vendido. Una senal que no se lee
 * directo en la tabla de productos: hay que ordenar y acumular para verla.
 */
async function concentracion(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<Concentracion> {
  const filas = await prisma.$queryRaw<
    {
      id_producto: string;
      nombre_producto: string;
      cantidad: Prisma.Decimal | null;
      ingresos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
    }[]
  >(Prisma.sql`
    SELECT
      id_producto,
      nombre_producto,
      sum(cantidad) AS cantidad,
      sum(ingresos) AS ingresos,
      sum(margen) AS margen
    FROM analitica.vista_ventas_producto
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY id_producto, nombre_producto
    ORDER BY ingresos DESC
  `);

  const totalIngresos = filas.reduce((acc, f) => acc + aNumero(f.ingresos), 0);
  if (filas.length === 0 || totalIngresos <= 0) {
    return { totalProductos: filas.length, numeroProductos: 0, porcentajeIngresos: 0, productos: [] };
  }

  let acumulado = 0;
  let n = filas.length;
  for (let i = 0; i < filas.length; i++) {
    acumulado += aNumero(filas[i]!.ingresos);
    if (acumulado / totalIngresos >= UMBRAL_CONCENTRACION) {
      n = i + 1;
      break;
    }
  }

  const productos = filas.slice(0, n).map((f) => {
    const cantidad = aNumero(f.cantidad);
    const margen = aNumero(f.margen);
    return {
      idProducto: f.id_producto,
      nombre: f.nombre_producto,
      cantidad,
      ingresos: aNumero(f.ingresos),
      margen,
      margenUnitario: calcularMargenUnitario(margen, cantidad),
    };
  });

  return {
    totalProductos: filas.length,
    numeroProductos: n,
    porcentajeIngresos: (productos.reduce((acc, p) => acc + p.ingresos, 0) / totalIngresos) * 100,
    productos,
  };
}

// Un producto se considera "estancado" cuando lleva sin venderse una porcion
// grande de todo el periodo con datos - no un numero fijo de dias. Un
// archivo de 2022 y uno de este mes no pueden usar la misma regla de "30
// dias": para el primero, 30 dias es un instante dentro de anios de
// historial; para el segundo, podria ser casi todo lo que hay cargado. El
// umbral se recalcula cada vez como una fraccion del rango de fechas real
// (desde la primera hasta la ultima venta del filtro activo), con un piso
// minimo para que un periodo muy corto no marque todo como estancado.
const FRACCION_ESTANCADO = 0.2; // el ultimo 20% del periodo, a grandes rasgos
const PISO_DIAS_ESTANCADO = 14;

/**
 * Productos que vendian y llevan una porcion grande del periodo sin ninguna
 * venta. La referencia de "hoy" es la fecha mas reciente que tiene el
 * negocio, no la fecha real: los datos cargados pueden ser historicos, y
 * comparar contra el calendario de verdad daria falsos positivos con
 * cualquier archivo que no sea de esta semana.
 */
async function estancados(
  idNegocio: string,
  parametros: ParametrosEstancados,
): Promise<ProductoEstancado[]> {
  const filtro = filtroFechas(parametros);
  const filas = await prisma.$queryRaw<
    {
      id_producto: string;
      nombre_producto: string;
      ultima_venta: Date;
      cantidad_total: Prisma.Decimal | null;
      dias_sin_venta: number;
      umbral_dias: number;
    }[]
  >(Prisma.sql`
    WITH totales AS (
      SELECT id_producto, nombre_producto, max(fecha) AS ultima_venta,
             sum(cantidad) AS cantidad_total
      FROM analitica.vista_ventas_producto
      WHERE id_negocio = ${idNegocio}
      ${filtro}
      GROUP BY id_producto, nombre_producto
    ),
    referencia AS (
      SELECT
        max(fecha) AS fecha_max,
        GREATEST(
          ${PISO_DIAS_ESTANCADO},
          round((max(fecha) - min(fecha)) * ${FRACCION_ESTANCADO})
        )::int AS umbral_dias
      FROM analitica.vista_ventas_diaria
      WHERE id_negocio = ${idNegocio}
      ${filtro}
    )
    SELECT
      t.id_producto,
      t.nombre_producto,
      t.ultima_venta,
      t.cantidad_total,
      (r.fecha_max - t.ultima_venta) AS dias_sin_venta,
      r.umbral_dias
    FROM totales t, referencia r
    WHERE (r.fecha_max - t.ultima_venta) >= r.umbral_dias
    ORDER BY dias_sin_venta DESC
    LIMIT ${parametros.limite}
  `);

  return filas.map((f) => ({
    idProducto: f.id_producto,
    nombre: f.nombre_producto,
    ultimaVenta: f.ultima_venta.toISOString().slice(0, 10),
    diasSinVenta: Number(f.dias_sin_venta),
    umbralDias: Number(f.umbral_dias),
    cantidadHistorica: aNumero(f.cantidad_total),
  }));
}

/**
 * Ventas por sucursal/local, sumadas en todo el rango filtrado. Viene vacio
 * si el negocio no tiene mas de una sucursal cargada (no todos los archivos
 * traen esa columna, ver mapeo.OPCIONALES) — la interfaz solo muestra este
 * desglose cuando hay algo que desglosar.
 */
async function ventasPorSucursal(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<VentasPorSucursal[]> {
  const filas = await prisma.$queryRaw<
    {
      id_sucursal: string;
      nombre_sucursal: string;
      numero_ventas: bigint | null;
      cantidad: Prisma.Decimal | null;
      ingresos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
    }[]
  >(Prisma.sql`
    SELECT
      id_sucursal,
      nombre_sucursal,
      sum(numero_ventas) AS numero_ventas,
      sum(cantidad) AS cantidad,
      sum(ingresos) AS ingresos,
      sum(margen) AS margen
    FROM analitica.vista_ventas_sucursal
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY id_sucursal, nombre_sucursal
    ORDER BY ingresos DESC
  `);

  return filas.map((f) => ({
    idSucursal: f.id_sucursal,
    nombre: f.nombre_sucursal,
    numeroVentas: f.numero_ventas ? Number(f.numero_ventas) : 0,
    cantidad: aNumero(f.cantidad),
    ingresos: aNumero(f.ingresos),
    margen: aNumero(f.margen),
  }));
}

/** Ventas por medio de pago, sumadas en todo el rango filtrado. Mismo caso
 * opcional que ventasPorSucursal. */
async function ventasPorMedioPago(
  idNegocio: string,
  parametros: RangoFechas,
): Promise<VentasPorMedioPago[]> {
  const filas = await prisma.$queryRaw<
    {
      id_medio_pago: string;
      nombre_medio_pago: string;
      numero_ventas: bigint | null;
      cantidad: Prisma.Decimal | null;
      ingresos: Prisma.Decimal | null;
      margen: Prisma.Decimal | null;
    }[]
  >(Prisma.sql`
    SELECT
      id_medio_pago,
      nombre_medio_pago,
      sum(numero_ventas) AS numero_ventas,
      sum(cantidad) AS cantidad,
      sum(ingresos) AS ingresos,
      sum(margen) AS margen
    FROM analitica.vista_ventas_medio_pago
    WHERE id_negocio = ${idNegocio}
    ${filtroFechas(parametros)}
    GROUP BY id_medio_pago, nombre_medio_pago
    ORDER BY ingresos DESC
  `);

  return filas.map((f) => ({
    idMedioPago: f.id_medio_pago,
    nombre: f.nombre_medio_pago,
    numeroVentas: f.numero_ventas ? Number(f.numero_ventas) : 0,
    cantidad: aNumero(f.cantidad),
    ingresos: aNumero(f.ingresos),
    margen: aNumero(f.margen),
  }));
}

/**
 * Una entrada del catalogo: nombre unico, descripcion y como ejecutarla.
 * "parametros" y "ejecutar" se mantienen en "unknown" a nivel de interfaz
 * (cada entrada hace su propio parseo/cast internamente) para que TypeScript
 * no intente invocar una union de funciones con firmas distintas.
 */
interface EntradaCatalogo {
  nombre: string;
  descripcion: string;
  parametros: {
    safeParse: (
      datos: unknown,
    ) => { success: true; data: unknown } | { success: false; error: z.ZodError };
  };
  ejecutar: (idNegocio: string, parametros: unknown) => Promise<unknown>;
}

export const CATALOGO_INDICADORES: EntradaCatalogo[] = [
  {
    nombre: "resumen",
    descripcion:
      "Ingresos, costos, ganancia/perdida y margen del periodo, con ticket promedio.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) => resumen(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "tendencia",
    descripcion: "Serie mensual de ingresos, costos y margen.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) => tendencia(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "tendencia_semanal",
    descripcion: "Serie semanal de ingresos, costos y margen (cada semana empieza el lunes).",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) =>
      tendenciaSemanal(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "dia_semana",
    descripcion: "Ingresos por dia de la semana: que dia vende mas y cual menos.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) => diaSemana(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "productos",
    descripcion: "Ranking de productos mas o menos vendidos, por cantidad, ingresos o margen.",
    parametros: esquemaParametrosProductos,
    ejecutar: (idNegocio, parametros) =>
      productos(idNegocio, parametros as ParametrosProductos),
  },
  {
    nombre: "concentracion",
    descripcion:
      "Cuantos productos concentran el 80% de los ingresos (regla 80/20): que tan dependiente es el negocio de pocos productos.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) => concentracion(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "estancados",
    descripcion:
      "Productos que vendian y llevan varios dias sin ninguna venta (posible sobre-stock o producto para retirar).",
    parametros: esquemaParametrosEstancados,
    ejecutar: (idNegocio, parametros) =>
      estancados(idNegocio, parametros as ParametrosEstancados),
  },
  {
    nombre: "ventas_sucursal",
    descripcion:
      "Ingresos, cantidad y margen por sucursal/local. Vacio si el negocio no tiene mas de una sucursal identificada en sus archivos.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) =>
      ventasPorSucursal(idNegocio, parametros as RangoFechas),
  },
  {
    nombre: "ventas_medio_pago",
    descripcion:
      "Ingresos, cantidad y margen por medio de pago. Vacio si los archivos no identifican el medio de pago.",
    parametros: esquemaRangoFechas,
    ejecutar: (idNegocio, parametros) =>
      ventasPorMedioPago(idNegocio, parametros as RangoFechas),
  },
];

export function buscarIndicador(nombre: string) {
  return CATALOGO_INDICADORES.find((i) => i.nombre === nombre);
}
