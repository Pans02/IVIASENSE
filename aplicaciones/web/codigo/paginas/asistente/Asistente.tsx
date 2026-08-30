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

type Pestana = "hallazgos" | "predicciones" | "conversacion";

const PESTANAS: { id: Pestana; texto: string; icono: typeof Lightbulb }[] = [
  { id: "hallazgos", texto: "Hallazgos", icono: Lightbulb },
  { id: "predicciones", texto: "Predicciones", icono: TrendingUp },
  { id: "conversacion", texto: "Conversacion", icono: MessageSquareText },
];

const HALLAZGOS = [
  {
    titulo: "Concentracion de la ganancia",
    texto: "El 70 % de tu margen vendra de unos pocos productos; el resto casi no aporta.",
  },
  {
    titulo: "Estacionalidad semanal",
    texto: "Se detectan dias y franjas horarias con ventas mucho mas bajas de lo normal.",
  },
  {
    titulo: "Promociones a perdida",
    texto: "Algunas ofertas se venden por debajo de su costo real una vez descontados los insumos.",
  },
  {
    titulo: "Productos estancados",
    texto: "Articulos con stock que llevan semanas sin rotar y ocupan capital.",
  },
];

const PREDICCIONES = [
  {
    titulo: "Ventas del proximo mes",
    texto: "Un rango estimado (optimista / probable / conservador) a partir de tu historial y la estacionalidad.",
  },
  {
    titulo: "Demanda por producto",
    texto: "Que necesitaras reponer y cuando, para no quedarte sin stock ni sobre-comprar.",
  },
  {
    titulo: "Escenarios «que pasaria si...»",
    texto: "Simula subir un precio, cambiar un proveedor o hacer una promocion y ve el efecto estimado en tu ganancia.",
  },
];

function Aviso() {
  return (
    <span className="chip chip-acento">Datos reales a partir del Mes 3</span>
  );
}

function Tarjetas({
  items,
}: {
  items: { titulo: string; texto: string }[];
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

const EJEMPLOS = [
  "¿Como van las ventas frente al mes pasado?",
  "¿Que producto me deja menos ganancia?",
  "¿Que deberia cambiar esta semana?",
  "¿Cuando conviene hacer una promocion?",
  "¿Que dias y horas vendo menos?",
];

function Conversacion({ negocio }: { negocio: string }) {
  return (
    <div className="panel-oscuro flex min-h-[24rem] flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        <div className="ml-auto max-w-[75%] rounded-2xl rounded-br-md bg-[var(--oscuro-acento)] px-3.5 py-2.5 text-[0.9rem] text-[#06322c]">
          ¿Que producto me deja menos ganancia?
        </div>
        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--oscuro-2)] px-3.5 py-2.5 text-[0.9rem] text-[var(--oscuro-texto)]">
          El <b>combo desayuno</b>. Se vende mucho, pero tras restar insumos su
          margen es del <b>6&nbsp;%</b>. Si subes el precio un 8&nbsp;% las ventas
          casi no bajan y ganarias unos <b>120&nbsp;$ mas al mes</b>.
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--oscuro-tenue)]">
            Prueba a preguntar sobre {negocio}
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
  );
}

export function Asistente() {
  const { negocioActivo } = useSesion();
  const [pestana, setPestana] = useState<Pestana>("hallazgos");
  const negocio = negocioActivo?.nombre ?? "tu negocio";

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">Asistente</h1>
        <p className="sub-pagina">
          El analisis de <b>{negocio}</b>, sus predicciones y un chat para
          preguntar en lenguaje normal. Todo en un mismo lugar.
        </p>
      </div>

      <div className="flex gap-1 rounded-lg border border-[var(--borde)] bg-[var(--superficie)] p-1">
        {PESTANAS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPestana(t.id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-[0.85rem] font-semibold transition-colors ${
              pestana === t.id
                ? "bg-[var(--acento-suave)] text-[var(--acento-fuerte)]"
                : "text-[var(--texto-tenue)] hover:bg-[var(--superficie-2)]"
            }`}
          >
            <t.icono className="size-4" strokeWidth={1.75} />
            {t.texto}
          </button>
        ))}
      </div>

      {pestana === "hallazgos" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[0.9rem] text-[var(--texto-tenue)]">
              Lo que el asistente encontrara en tus datos, en frases claras.
            </p>
            <Aviso />
          </div>
          <Tarjetas items={HALLAZGOS} />
        </div>
      )}

      {pestana === "predicciones" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[0.9rem] text-[var(--texto-tenue)]">
              Como podrian ir las ventas y que pasaria si cambias algo.
            </p>
            <Aviso />
          </div>
          <Tarjetas items={PREDICCIONES} />
        </div>
      )}

      {pestana === "conversacion" && <Conversacion negocio={negocio} />}

      <p className="text-xs text-[var(--texto-debil)]">
        El asistente solo ve los datos del negocio seleccionado. Nunca ejecuta
        acciones por su cuenta: solo analiza, responde y recomienda.
      </p>
    </section>
  );
}
