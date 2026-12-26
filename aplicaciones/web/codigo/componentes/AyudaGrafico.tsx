// Boton pequeno de ayuda para un grafico o tabla: no ocupa espacio fijo,
// solo se abre si alguien realmente lo necesita (Semana 17 del rediseno).

import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

export function AyudaGrafico({ titulo, texto }: { titulo: string; texto: string }) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    function alHacerClicFuera(e: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    document.addEventListener("mousedown", alHacerClicFuera);
    return () => document.removeEventListener("mousedown", alHacerClicFuera);
  }, [abierto]);

  return (
    <div ref={contenedorRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={titulo}
        aria-expanded={abierto}
        className="-m-2 p-2 text-[var(--texto-debil)] transition-colors hover:text-[var(--acento-fuerte)]"
      >
        <Info className="size-3.5" strokeWidth={1.75} />
      </button>
      {abierto && (
        <div
          role="tooltip"
          className="absolute left-0 top-full z-10 mt-1.5 w-56 max-w-[80vw] rounded-lg border border-[var(--borde)] bg-[var(--superficie)] p-3 text-left shadow-[var(--sombra-1)]"
        >
          <p className="text-[0.8rem] font-semibold">{titulo}</p>
          <p className="mt-1 text-[0.78rem] text-[var(--texto-tenue)]">{texto}</p>
        </div>
      )}
    </div>
  );
}
