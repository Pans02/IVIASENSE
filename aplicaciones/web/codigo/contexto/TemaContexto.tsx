// Tono claro/oscuro de la interfaz (Semana 18). Mismo patron que el idioma
// (i18n/contexto.tsx): un contexto simple, guardado por dispositivo en
// localStorage, sin backend de por medio - es una preferencia de como se ve
// la pantalla, no un dato del negocio. Se cambia desde Mi cuenta.

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Tema = "claro" | "oscuro";

const CLAVE_TEMA = "iviasense.tema";

function temaGuardado(): Tema {
  try {
    const v = localStorage.getItem(CLAVE_TEMA);
    if (v === "claro" || v === "oscuro") return v;
  } catch {
    /* sin almacenamiento: se usa el valor por defecto */
  }
  return "claro";
}

interface ValorTema {
  tema: Tema;
  cambiarTema: (tema: Tema) => void;
}

const Contexto = createContext<ValorTema | null>(null);

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaGuardado);

  // useLayoutEffect (no useEffect): se aplica antes de que el navegador
  // pinte, para no ver un parpadeo del tema anterior al cambiar.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-tema", tema);
  }, [tema]);

  const cambiarTema = useCallback((nuevo: Tema) => {
    setTema(nuevo);
    try {
      localStorage.setItem(CLAVE_TEMA, nuevo);
    } catch {
      /* sin almacenamiento: no persiste, pero funciona igual en la sesion */
    }
  }, []);

  const valor = useMemo(() => ({ tema, cambiarTema }), [tema, cambiarTema]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useTema(): ValorTema {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useTema debe usarse dentro de <TemaProvider>");
  return valor;
}
