// Modulo del asistente. Es un apartado del menu (no un chat emergente) y
// reune todo lo que produce la IA sobre el negocio:
//   - Hallazgos   : lo que encuentra en tus datos.
//   - Predicciones: como podrian ir las ventas y escenarios "que pasaria si".
//   - Conversacion: preguntas en lenguaje normal.
// Los datos reales llegan en el Mes 3; ahora se muestra la estructura.

import { useState } from "react";
import {
  Lightbulb,
  MessageSquareText,
  Send,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";

type Pestana = "hallazgos" | "predicciones" | "conversacion";

function Aviso({ texto }: { texto: string }) {
  return <span className="chip chip-acento">{texto}</span>;
}

function Tarjetas({
  items,
}: {
  items: readonly { titulo: string; texto: string }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((h) => (
        <div key={h.titulo} className="tarjeta p-4">
          <div className="flex items-center gap-2">
            <Sparkles
              className="size-4 text-[var(--acento)]"
              strokeWidth={1.75}
            />
            <span className="font-semibold">{h.titulo}</span>
          </div>
          <p className="mt-1.5 text-[0.9rem] text-[var(--texto-tenue)]">
            {h.texto}
          </p>
        </div>
      ))}
    </div>
  );
}

function Conversacion({ negocio }: { negocio: string }) {
  const t = useT();
  return (
    <div className="panel-oscuro flex min-h-[24rem] flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        <div className="ml-auto max-w-[75%] rounded-2xl rounded-br-md bg-[var(--oscuro-acento)] px-3.5 py-2.5 text-[0.9rem] text-[#06322c]">
          {t.asistente.preguntaEjemplo}
        </div>
        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--oscuro-2)] px-3.5 py-2.5 text-[0.9rem] text-[var(--oscuro-texto)]">
          {t.asistente.respuestaEjemplo1}{" "}
          <b>{t.asistente.respuestaEjemploComboDesayuno}</b>
          {t.asistente.respuestaEjemplo2}{" "}
          <b>{t.asistente.respuestaEjemplo3}</b>
          {t.asistente.respuestaEjemplo4}{" "}
          <b>{t.asistente.respuestaEjemplo5}</b>
          {t.asistente.respuestaEjemplo6}
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--oscuro-tenue)]">
            {t.asistente.pruebaAPreguntar(negocio)}
          </p>
          <div className="flex flex-wrap gap-2">
            {t.asistente.ejemplosPregunta.map((q) => (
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
      <div className="border-t border-[var(--oscuro-borde)] p-3">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--oscuro-borde)] bg-[var(--oscuro-2)] px-3.5 py-2.5">
          <Sparkles
            className="size-4 shrink-0 text-[var(--oscuro-acento)]"
            strokeWidth={1.75}
          />
          <input
            disabled
            placeholder={t.asistente.placeholderChat}
            className="flex-1 bg-transparent text-[0.9rem] text-[var(--oscuro-texto)] outline-none placeholder:text-[var(--oscuro-tenue)]"
          />
          <Send
            className="size-4 shrink-0 text-[var(--oscuro-tenue)]"
            strokeWidth={1.75}
          />
        </div>
      </div>
    </div>
  );
}

export function Asistente() {
  const { negocioActivo } = useSesion();
  const t = useT();
  const [pestana, setPestana] = useState<Pestana>("hallazgos");
  const negocio = negocioActivo?.nombre ?? t.asistente.tuNegocio;

  const PESTANAS: { id: Pestana; texto: string; icono: typeof Lightbulb }[] = [
    { id: "hallazgos", texto: t.asistente.pestanaHallazgos, icono: Lightbulb },
    { id: "predicciones", texto: t.asistente.pestanaPredicciones, icono: TrendingUp },
    { id: "conversacion", texto: t.asistente.pestanaConversacion, icono: MessageSquareText },
  ];

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">{t.asistente.titulo}</h1>
        <p className="sub-pagina">
          {t.asistente.subtitulo1} <b>{negocio}</b>, {t.asistente.subtitulo2}
        </p>
      </div>

      <div className="flex gap-1 rounded-lg border border-[var(--borde)] bg-[var(--superficie)] p-1">
        {PESTANAS.map((pes) => (
          <button
            key={pes.id}
            type="button"
            onClick={() => setPestana(pes.id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-[0.85rem] font-semibold transition-colors ${
              pestana === pes.id
                ? "bg-[var(--acento-suave)] text-[var(--acento-fuerte)]"
                : "text-[var(--texto-tenue)] hover:bg-[var(--superficie-2)]"
            }`}
          >
            <pes.icono className="size-4" strokeWidth={1.75} />
            {pes.texto}
          </button>
        ))}
      </div>

      {pestana === "hallazgos" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[0.9rem] text-[var(--texto-tenue)]">
              {t.asistente.hallazgosDescripcion}
            </p>
            <Aviso texto={t.asistente.datosDesdeMes3} />
          </div>
          <Tarjetas items={t.asistente.hallazgos} />
        </div>
      )}

      {pestana === "predicciones" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[0.9rem] text-[var(--texto-tenue)]">
              {t.asistente.prediccionesDescripcion}
            </p>
            <Aviso texto={t.asistente.datosDesdeMes3} />
          </div>
          <Tarjetas items={t.asistente.predicciones} />
        </div>
      )}

      {pestana === "conversacion" && <Conversacion negocio={negocio} />}

      <p className="text-xs text-[var(--texto-debil)]">{t.asistente.piePagina}</p>
    </section>
  );
}
