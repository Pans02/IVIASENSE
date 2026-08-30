// Seccion del asistente: aqui vivira el chat con la IA (Mes 3). Por ahora
// muestra de que se le podra preguntar y una respuesta de ejemplo.

import { Send, Sparkles } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";

const EJEMPLOS = [
  "¿Como van las ventas frente al mes pasado?",
  "¿Que producto me deja menos ganancia?",
  "¿Que deberia cambiar esta semana?",
  "¿Cuando conviene hacer una promocion?",
  "¿Que dias y horas vendo menos?",
];

export function Asistente() {
  const { negocioActivo } = useSesion();

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">Asistente</h1>
        <p className="sub-pagina">
          Preguntale a{" "}
          {negocioActivo ? <b>{negocioActivo.nombre}</b> : "tu negocio"} con tus
          palabras. Responde claro y te dice que hacer, no solo cifras.
        </p>
      </div>

      <div className="panel-oscuro flex min-h-[26rem] flex-col overflow-hidden">
        {/* conversacion (vista previa) */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div className="ml-auto max-w-[75%] rounded-2xl rounded-br-md bg-[var(--oscuro-acento)] px-3.5 py-2.5 text-[0.9rem] text-[#06322c]">
            ¿Que producto me deja menos ganancia?
          </div>
          <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--oscuro-2)] px-3.5 py-2.5 text-[0.9rem] text-[var(--oscuro-texto)]">
            El <b>combo desayuno</b>. Se vende mucho, pero tras restar insumos su
            margen es del <b>6&nbsp;%</b>. Si subes el precio un 8&nbsp;% las
            ventas casi no bajan y ganarias unos <b>120&nbsp;$ mas al mes</b>.
          </div>

          <div className="mt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--oscuro-tenue)]">
              Prueba a preguntar
            </p>
            <div className="flex flex-wrap gap-2">
              {EJEMPLOS.map((q) => (
                <span
                  key={q}
                  className="rounded-full border border-[var(--oscuro-borde)] px-3 py-1.5 text-[0.82rem] text-[var(--oscuro-tenue)]"
                >
                  {q}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* redactor (desactivado hasta el Mes 3) */}
        <div className="border-t border-[var(--oscuro-borde)] p-3">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--oscuro-borde)] bg-[var(--oscuro-2)] px-3.5 py-2.5">
            <Sparkles
              className="size-4 shrink-0 text-[var(--oscuro-acento)]"
              strokeWidth={1.75}
            />
            <input
              disabled
              placeholder="El asistente estara disponible en el Mes 3..."
              className="flex-1 bg-transparent text-[0.9rem] text-[var(--oscuro-texto)] outline-none placeholder:text-[var(--oscuro-tenue)]"
            />
            <Send
              className="size-4 shrink-0 text-[var(--oscuro-tenue)]"
              strokeWidth={1.75}
            />
          </div>
        </div>
      </div>

      <p className="text-xs text-[var(--texto-debil)]">
        El asistente solo vera los datos del negocio seleccionado. Nunca ejecuta
        acciones por su cuenta: solo responde y recomienda.
      </p>
    </section>
  );
}
