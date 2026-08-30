// Estado de sesion de toda la web: quien ha iniciado sesion, sus negocios y
// cual es el negocio activo. Cualquier componente lo usa con useSesion().

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  NegocioResumen,
  RespuestaAcceso,
  RespuestaSesion,
  UsuarioPublico,
} from "@iviasense/tipos";
import {
  alCaducarSesion,
  establecerTokenAcceso,
  pedir,
} from "../utilidades/cliente-api";

const CLAVE_NEGOCIO = "iviasense.negocioActivo";

interface ValorSesion {
  cargando: boolean;
  usuario: UsuarioPublico | null;
  negocios: NegocioResumen[];
  negocioActivo: NegocioResumen | null;
  elegirNegocio: (idNegocio: string) => void;
  iniciarSesion: (
    correo: string,
    clave: string,
    codigo2fa?: string,
  ) => Promise<void>;
  registrarse: (
    nombre: string,
    correo: string,
    clave: string,
  ) => Promise<void>;
  cerrarSesion: () => Promise<void>;
  recargarNegocios: () => Promise<void>;
  actualizarUsuario: (usuario: UsuarioPublico) => void;
}

const Contexto = createContext<ValorSesion | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [negocios, setNegocios] = useState<NegocioResumen[]>([]);
  const [idNegocioActivo, setIdNegocioActivo] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CLAVE_NEGOCIO);
    } catch {
      return null;
    }
  });

  const aplicarSesion = useCallback((datos: RespuestaSesion) => {
    setUsuario(datos.usuario);
    setNegocios(datos.negocios);
  }, []);

  const limpiar = useCallback(() => {
    establecerTokenAcceso(null);
    setUsuario(null);
    setNegocios([]);
  }, []);

  // Al cargar la web: intentar recuperar la sesion desde la cookie de refresco.
  useEffect(() => {
    alCaducarSesion(() => limpiar());

    (async () => {
      try {
        const acceso = await pedir<RespuestaAcceso>("/acceso/refresco", {
          method: "POST",
        });
        establecerTokenAcceso(acceso.tokenAcceso);
        aplicarSesion(await pedir<RespuestaSesion>("/acceso/yo"));
      } catch {
        limpiar();
      } finally {
        setCargando(false);
      }
    })();
  }, [aplicarSesion, limpiar]);

  const elegirNegocio = useCallback((id: string) => {
    setIdNegocioActivo(id);
    try {
      localStorage.setItem(CLAVE_NEGOCIO, id);
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  }, []);

  const trasAcceder = useCallback(
    async (acceso: RespuestaAcceso) => {
      establecerTokenAcceso(acceso.tokenAcceso);
      aplicarSesion(await pedir<RespuestaSesion>("/acceso/yo"));
    },
    [aplicarSesion],
  );

  const iniciarSesion = useCallback(
    async (correo: string, clave: string, codigo2fa?: string) => {
      const acceso = await pedir<RespuestaAcceso>("/acceso/inicio", {
        method: "POST",
        body: JSON.stringify({ correo, clave, codigo2fa }),
      });
      await trasAcceder(acceso);
    },
    [trasAcceder],
  );

  const registrarse = useCallback(
    async (nombre: string, correo: string, clave: string) => {
      const acceso = await pedir<RespuestaAcceso>("/acceso/registro", {
        method: "POST",
        body: JSON.stringify({ nombre, correo, clave, consentimiento: true }),
      });
      await trasAcceder(acceso);
    },
    [trasAcceder],
  );

  const cerrarSesion = useCallback(async () => {
    try {
      await pedir<void>("/acceso/cierre", { method: "POST" });
    } finally {
      limpiar();
    }
  }, [limpiar]);

  const recargarNegocios = useCallback(async () => {
    setNegocios(await pedir<NegocioResumen[]>("/negocios"));
  }, []);

  // No se elige un negocio por defecto: solo hay negocio activo si la persona
  // lo escogio (y sigue existiendo).
  const negocioActivo = useMemo(
    () => negocios.find((n) => n.id === idNegocioActivo) ?? null,
    [negocios, idNegocioActivo],
  );

  const valor: ValorSesion = {
    cargando,
    usuario,
    negocios,
    negocioActivo,
    elegirNegocio,
    iniciarSesion,
    registrarse,
    cerrarSesion,
    recargarNegocios,
    actualizarUsuario: setUsuario,
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): ValorSesion {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useSesion debe usarse dentro de <SesionProvider>");
  return valor;
}
