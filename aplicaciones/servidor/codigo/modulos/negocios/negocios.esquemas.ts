// Validacion de los datos de las rutas de negocios.

import { z } from "zod";
// Desde "/sectores" (JavaScript plano) y no desde la raiz del paquete, que
// es TypeScript: en Vercel la funcion no compila .ts dentro de node_modules.
import { SECTORES_NEGOCIO } from "@iviasense/tipos/sectores";

const textoCorto = z.string().trim().min(1).max(120);
const opcional = z.string().trim().max(120).optional();
const anioActual = new Date().getFullYear();

// Lista cerrada (ver SECTORES_NEGOCIO en @iviasense/tipos): un negocio ya
// guardado con un sector viejo en texto libre (de antes de esta lista) sigue
// leyendose bien, simplemente no se puede volver a guardar con ese valor
// salvo que se elija uno de la lista.
const sectorValido = z.enum(SECTORES_NEGOCIO).optional();

const camposNegocio = {
  sector: sectorValido,
  area: opcional,
  tamano: z.enum(["1-5", "6-20", "21-50", "51+"]).optional(),
  region: z.string().trim().max(80).optional(),
  comuna: z.string().trim().max(80).optional(),
  anioInicio: z.coerce
    .number()
    .int()
    .min(1900)
    .max(anioActual)
    .optional(),
  moneda: z.enum(["CLP", "USD", "EUR", "UF"]).optional(),
  descripcion: z.string().trim().max(2000).optional(),
};

export const esquemaCrearNegocio = z.object({
  nombre: textoCorto,
  ...camposNegocio,
});

export const esquemaActualizarNegocio = z
  .object({
    nombre: textoCorto.optional(),
    sector: z.enum(SECTORES_NEGOCIO).nullable().optional(),
    area: opcional.or(z.null()),
    tamano: z.enum(["1-5", "6-20", "21-50", "51+"]).nullable().optional(),
    region: z.string().trim().max(80).nullable().optional(),
    comuna: z.string().trim().max(80).nullable().optional(),
    anioInicio: z.coerce.number().int().min(1900).max(anioActual).nullable().optional(),
    moneda: z.enum(["CLP", "USD", "EUR", "UF"]).optional(),
    descripcion: z.string().trim().max(2000).nullable().optional(),
    configuracion: z.record(z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "No hay nada que actualizar",
  });
