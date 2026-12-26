// Validacion de los datos que llegan a las rutas de acceso.

import { z } from "zod";
import { LARGO_MAXIMO_CLAVE, reglasQueFaltan } from "@iviasense/tipos/clave";

// Contraseña segura (mismas reglas que muestra la web, en compartido/tipos/
// clave.js): se exige al crear la cuenta y al cambiar la contraseña.
const MENSAJES_REGLA: Record<string, string> = {
  largo: "al menos 10 caracteres",
  mayuscula: "una mayuscula",
  minuscula: "una minuscula",
  numero: "un numero",
  simbolo: "un simbolo (por ejemplo ! ? # $ %)",
};

const claveSegura = z
  .string()
  .max(LARGO_MAXIMO_CLAVE)
  .superRefine((clave, ctx) => {
    const faltan = reglasQueFaltan(clave);
    if (faltan.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `La contraseña debe tener ${faltan.map((r) => MENSAJES_REGLA[r]).join(", ")}`,
      });
    }
  });

export const esquemaRegistro = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(120),
  correo: z.string().trim().toLowerCase().email("Correo no valido"),
  clave: claveSegura,
  // Consentimiento explicito del tratamiento de datos (Ley 19.628 / 21.719).
  consentimiento: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar la politica de privacidad" }),
  }),
});

export const esquemaInicioSesion = z.object({
  correo: z.string().trim().toLowerCase().email("Correo no valido"),
  // Tope de largo tambien en el login (no solo al crear la clave): sin esto,
  // un texto gigante llega tal cual a argon2.verify, que es deliberadamente
  // costoso de calcular - una forma barata de agotar CPU del servidor.
  clave: z.string().min(1, "Falta la clave").max(200),
  codigo2fa: z.string().trim().min(6).max(10).optional(),
});

export const esquemaEditarPerfil = z
  .object({
    nombre: z.string().trim().min(2, "El nombre es muy corto").max(120).optional(),
    correo: z.string().trim().toLowerCase().email("Correo no valido").optional(),
    telefono: z.string().trim().max(40).nullable().optional(),
    direccion: z.string().trim().max(250).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "No hay nada que actualizar",
  });

export const esquemaCambiarClave = z
  .object({
    claveActual: z.string().min(1, "Falta la contrasena actual").max(200),
    claveNueva: claveSegura,
  })
  .refine((v) => v.claveNueva !== v.claveActual, {
    message: "La nueva contraseña debe ser distinta de la actual",
    path: ["claveNueva"],
  });

export const esquemaCodigo2FA = z.object({
  codigo: z.string().trim().min(6, "El codigo tiene 6 digitos").max(10),
});

export type DatosRegistro = z.infer<typeof esquemaRegistro>;
export type DatosInicioSesion = z.infer<typeof esquemaInicioSesion>;
