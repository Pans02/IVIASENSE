// Idioma general de la interfaz (ES/EN). Selector unico: al cambiarlo, toda
// la web cambia — nunca queda una pantalla a medias en otro idioma.
//
// Los textos en si viven en ./es.ts y ./en.ts. useT() devuelve el diccionario
// completo del idioma activo, ya tipado: "en.ts" debe tener exactamente la
// misma forma que "es.ts" (lo exige MismaForma), asi que a una clave nueva en
// espanol le falta su traduccion en ingles, tsc lo marca en vez de romperse
// en tiempo de ejecucion.

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { es } from "./es";
import { en } from "./en";
import type { Traducciones } from "./tipos";

export type Idioma = "es" | "en";

const CLAVE_IDIOMA = "iviasense.idioma";
const DICCIONARIOS: Record<Idioma, Traducciones> = { es, en };

function idiomaGuardado(): Idioma {
  try {
    const v = localStorage.getItem(CLAVE_IDIOMA);
    if (v === "es" || v === "en") return v;
  } catch {
    /* sin almacenamiento: se usa el valor por defecto */
  }
  return "es";
}

interface ValorIdioma {
  idioma: Idioma;
  cambiarIdioma: (idioma: Idioma) => void;
}

const Contexto = createContext<ValorIdioma | null>(null);

export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(idiomaGuardado);

  const cambiarIdioma = useCallback((nuevo: Idioma) => {
    setIdioma(nuevo);
    try {
      localStorage.setItem(CLAVE_IDIOMA, nuevo);
    } catch {
      /* sin almacenamiento: no persiste, pero funciona igual en la sesion */
    }
  }, []);

  const valor = useMemo(() => ({ idioma, cambiarIdioma }), [idioma, cambiarIdioma]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useIdioma(): ValorIdioma {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useIdioma debe usarse dentro de <IdiomaProvider>");
  return valor;
}

/** El diccionario completo del idioma activo, ya tipado. */
export function useT(): Traducciones {
  const { idioma } = useIdioma();
  return DICCIONARIOS[idioma];
}
