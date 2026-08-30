// Validacion de los datos de las rutas de negocios.

import { z } from "zod";

const textoCorto = z.string().trim().min(1).max(120);
const opcional = z.string().trim().max(120).optional();
const anioActual = new Date().getFullYear();

const camposNegocio = {
  sector: opcional,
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
    sector: opcional.or(z.null()),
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
