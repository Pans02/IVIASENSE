// Lista de requisitos de la contraseña, marcados en vivo mientras la persona
// escribe. Usa las mismas reglas que exige el servidor (compartido/tipos/
// clave.js), asi lo que se ve aqui es exactamente lo que se va a validar.

import { Check, Circle } from "lucide-react";
import { REGLAS_CLAVE } from "@iviasense/tipos/clave";
import { useT } from "../i18n/contexto";

export function RequisitosClave({ clave }: { clave: string }) {
  const t = useT();
  return (
    <div className="-mt-1.5 text-[0.78rem]" aria-live="polite">
      <p className="mb-1 text-[var(--texto-debil)]">{t.acceso.claveRequisitos}</p>
      <ul className="grid gap-0.5 sm:grid-cols-2">
        {REGLAS_CLAVE.map((regla) => {
          const cumple = regla.cumple(clave);
          const Icono = cumple ? Check : Circle;
          return (
            <li
              key={regla.id}
              className={`flex items-center gap-1.5 ${
                cumple ? "text-[var(--positivo)]" : "text-[var(--texto-tenue)]"
              }`}
            >
              <Icono className="size-3.5 shrink-0" strokeWidth={cumple ? 2.5 : 1.75} />
              <span>
                {t.acceso.reglasClave[regla.id]}
                <span className="sr-only">{cumple ? " ✓" : ""}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
