// Amplia el objeto Request de Express con lo que ponen nuestros middlewares:
//   - usuario:    lo pone "autenticado" tras validar el token de acceso.
//   - negocio:    lo pone "contextoNegocio" tras comprobar el acceso al negocio.
//   - rolEnNegocio: rol de la persona dentro de ese negocio.

import type { RolNegocio } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      usuario?: {
        id: string;
        nombre: string;
        correo: string;
        rolGeneral: "normal" | "soporte";
      };
      negocio?: { id: string; nombre: string };
      rolEnNegocio?: RolNegocio;
    }
  }
}

export {};
