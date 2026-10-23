// Validacion de los parametros de consulta de los indicadores.

import { z } from "zod";

const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato AAAA-MM-DD");

/**
 * Filtro comun a todos los indicadores: rango de fechas opcional, y
 * "idImportacion" opcional para ver solo el aporte de un archivo concreto en
 * vez del negocio completo (sin el, el indicador es global).
 */
export const esquemaRangoFechas = z.object({
  desde: fechaIso.optional(),
  hasta: fechaIso.optional(),
  idImportacion: z.string().trim().min(1).optional(),
});

export type RangoFechas = z.infer<typeof esquemaRangoFechas>;

/** Parametros del indicador "productos" (mas y menos vendidos). */
export const esquemaParametrosProductos = esquemaRangoFechas.extend({
  direccion: z.enum(["mas", "menos"]).default("mas"),
  criterio: z
    .enum(["cantidad", "ingresos", "margen", "margen_unitario"])
    .default("cantidad"),
  limite: z.coerce.number().int().min(1).max(50).default(10),
});

export type ParametrosProductos = z.infer<typeof esquemaParametrosProductos>;

/** Parametros del indicador "estancados" (sin ventas hace tiempo).
 *
 * Ya no recibe "diasSinVenta" como numero fijo (Semana 23): el umbral se
 * calcula solo, como una fraccion del periodo real con datos, para que un
 * archivo de hace anios no use la misma regla de "30 dias" que uno de esta
 * semana - ver la constante FRACCION_ESTANCADO en indicadores.catalogo.ts. */
export const esquemaParametrosEstancados = esquemaRangoFechas.extend({
  limite: z.coerce.number().int().min(1).max(50).default(10),
});

export type ParametrosEstancados = z.infer<typeof esquemaParametrosEstancados>;
