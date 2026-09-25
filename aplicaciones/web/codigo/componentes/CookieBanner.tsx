// Aviso de cookies (Semana 17 del rediseno): solo cookies propias
// necesarias para la sesion, nada de publicidad ni terceros - pero se
// avisa igual, por transparencia con quien visita la plataforma.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie } from "lucide-react";
import { useT } from "../i18n/contexto";

const CLAVE_ALMACENAMIENTO = "iviasense-cookies-aceptadas";

export function CookieBanner() {
  const t = useT();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(CLAVE_ALMACENAMIENTO) !== "1");
    } catch {
      setVisible(false);
    }
  }, []);

  function aceptar() {
    setVisible(false);
    try {
      localStorage.setItem(CLAVE_ALMACENAMIENTO, "1");
    } catch {
      // Almacenamiento no disponible (modo privado, etc.): el banner
      // volvera a aparecer la proxima vez, sin romper nada.
    }
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--borde)] bg-[var(--superficie)] px-4 py-3.5 shadow-[var(--sombra-2)]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3">
        <Cookie className="size-5 shrink-0 text-[var(--acento)]" strokeWidth={1.75} />
        <p className="flex-1 text-[0.82rem] text-[var(--texto-tenue)]">
          {t.cookies.mensaje}{" "}
          <Link to="/privacidad" className="font-medium text-[var(--acento-fuerte)] hover:underline">
            {t.cookies.verPrivacidad}
          </Link>
        </p>
        <button type="button" onClick={aceptar} className="boton boton-primario shrink-0">
          {t.cookies.aceptar}
        </button>
      </div>
    </div>
  );
}
