// Amplia el objeto Request de Express con lo que ponen nuestros middlewares:
//   - usuario:  lo pone "autenticado" tras validar el token de acceso.
//   - negocio:  lo pone "negocioPropio" tras comprobar que el negocio es del
//               usuario que hace la peticion.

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
    }
  }
}

export {};
