// Validacion de los datos que llegan a las rutas de acceso.

import { z } from "zod";

export const esquemaRegistro = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(120),
  correo: z.string().trim().toLowerCase().email("Correo no valido"),
  clave: z
    .string()
    .min(8, "La clave debe tener al menos 8 caracteres")
    .max(200),
});

export const esquemaInicioSesion = z.object({
  correo: z.string().trim().toLowerCase().email("Correo no valido"),
  clave: z.string().min(1, "Falta la clave"),
});

export type DatosRegistro = z.infer<typeof esquemaRegistro>;
export type DatosInicioSesion = z.infer<typeof esquemaInicioSesion>;
