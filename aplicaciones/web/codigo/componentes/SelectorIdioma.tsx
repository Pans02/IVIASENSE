// Selector de idioma general (ES/EN). Un solo boton que alterna: mas simple
// que un desplegable para dos opciones, y no hay que traducir su contenido.

import { Languages } from "lucide-react";
import { useIdioma, useT } from "../i18n/contexto";

export function SelectorIdioma({ oscuro = false }: { oscuro?: boolean }) {
  const { idioma, cambiarIdioma } = useIdioma();
  const t = useT();
  const siguiente = idioma === "es" ? "en" : "es";

  return (
    <button
      type="button"
      onClick={() => cambiarIdioma(siguiente)}
      title={t.idioma.cambiar}
      aria-label={t.idioma.cambiar}
      className={
        oscuro
          ? "nav-enlace"
          : "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-semibold text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)] hover:text-[var(--texto)]"
      }
    >
      <Languages className="size-4" strokeWidth={1.75} />
      {idioma.toUpperCase()}
    </button>
  );
}
