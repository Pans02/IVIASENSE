// Validacion de los datos de las rutas de negocios y de sus miembros.

import { z } from "zod";

const textoCorto = z.string().trim().min(1).max(120);

export const esquemaCrearNegocio = z.object({
  nombre: textoCorto,
  sector: z.string().trim().max(120).optional(),
  descripcion: z.string().trim().max(2000).optional(),
});

export const esquemaActualizarNegocio = z
  .object({
    nombre: textoCorto.optional(),
    sector: z.string().trim().max(120).nullable().optional(),
    descripcion: z.string().trim().max(2000).nullable().optional(),
    configuracion: z.record(z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "No hay nada que actualizar",
  });

export const esquemaRol = z.enum(["administrador", "consulta"]);

export const esquemaAgregarMiembro = z.object({
  correo: z.string().trim().toLowerCase().email("Correo no valido"),
  rol: esquemaRol,
});

export const esquemaCambiarRol = z.object({ rol: esquemaRol });
