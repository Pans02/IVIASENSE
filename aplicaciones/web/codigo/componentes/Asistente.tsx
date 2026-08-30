// Panel lateral del asistente. Por ahora es una vista previa: muestra de que
// se le podra preguntar. La conversacion real llega en el Mes 3.

import { AnimatePresence, motion } from "framer-motion";
import { Send, Sparkles, X } from "lucide-react";

const EJEMPLOS = [
  "¿Como van las ventas frente al mes pasado?",
  "¿Que producto me deja menos ganancia?",
  "¿Que deberia cambiar esta semana?",
  "¿Cuando conviene hacer una promocion?",
];

export function Asistente({
  abierto,
  onCerrar,
}: {
  abierto: boolean;
  onCerrar: () => void;
}) {
  return (
    <AnimatePresence>
      {abierto && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-[rgba(16,24,40,0.28)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onCerrar}
          />
          <motion.aside
            className="fixed right-0 top-0 z-50 flex h-full w-[min(24rem,100vw)] flex-col border-l border-[var(--borde)] bg-[var(--superficie)]"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <header className="flex items-center justify-between border-b border-[var(--borde)] px-5 py-3.5">
              <span className="flex items-center gap-2 font-semibold">
                <Sparkles
                  className="size-4 text-[var(--acento)]"
                  strokeWidth={1.75}
                />
                Asistente
              </span>
              <button
                type="button"
                onClick={onCerrar}
                aria-label="Cerrar"
                className="boton boton-fantasma size-8 p-0"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              <p className="text-sm text-[var(--texto-tenue)]">
                Preguntale sobre tu negocio con tus palabras. Te responde claro y
                te dice que hacer, no solo cifras.
              </p>

              <div className="rounded-xl bg-[var(--acento-suave)] p-3.5 text-sm text-[var(--acento-fuerte)]">
                <span className="font-semibold">Ejemplo de respuesta</span>
                <p className="mt-1.5 text-[var(--texto)]">
                  «El <b>combo desayuno</b> se vende mucho, pero su margen es del
                  6&nbsp;%. Subir el precio un 8&nbsp;% te daria unos{" "}
                  <b>+120&nbsp;$ al mes</b> sin perder clientes.»
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--texto-debil)]">
                  Podras preguntar
                </p>
                <div className="flex flex-col gap-2">
                  {EJEMPLOS.map((q) => (
                    <span
                      key={q}
                      className="rounded-lg border border-[var(--borde)] px-3 py-2 text-sm text-[var(--texto-tenue)]"
                    >
                      {q}
                    </span>
                  ))}
                </div>
              </div>

              <p className="chip chip-acento">Disponible desde el Mes 3</p>
            </div>

            <div className="border-t border-[var(--borde)] p-4">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--borde-fuerte)] bg-[var(--superficie-2)] px-3 py-2 opacity-60">
                <input
                  disabled
                  placeholder="Escribe tu pregunta..."
                  className="flex-1 bg-transparent text-sm outline-none"
                />
                <Send className="size-4 text-[var(--texto-debil)]" strokeWidth={1.75} />
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
