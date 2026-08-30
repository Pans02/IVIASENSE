import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  FileSpreadsheet,
  Lock,
  MessageSquareText,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";

/* ---- utilidades ---------------------------------------------------------- */

const reduce =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Contador({
  hasta,
  prefijo = "",
  sufijo = "",
  decimales = 0,
}: {
  hasta: number;
  prefijo?: string;
  sufijo?: string;
  decimales?: number;
}) {
  const [v, setV] = useState(reduce ? hasta : 0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const t0 = performance.now();
    const dur = 1100;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setV(hasta * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [hasta]);
  return (
    <>
      {prefijo}
      {v.toLocaleString("es-ES", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales,
      })}
      {sufijo}
    </>
  );
}

// Aparicion al montar (no depende del scroll: el contenido nunca queda oculto).
function Seccion({
  children,
  className = "",
  retraso = 0,
}: {
  children: React.ReactNode;
  className?: string;
  retraso?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut", delay: retraso }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ---- maqueta del panel (visual del hero) ------------------------------- */

function MaquetaPanel() {
  return (
    <div className="flota tarjeta w-full max-w-[26rem] p-5 shadow-[var(--sombra-3)]">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Resumen · Cafeteria Central</span>
        <span className="chip chip-acento">Marzo</span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          { l: "Ingresos", v: 48210, p: "$" },
          { l: "Margen", v: 31.4, s: "%", d: 1 },
          { l: "Unidades", v: 1284 },
        ].map((k) => (
          <div key={k.l} className="rounded-lg bg-[var(--superficie-2)] p-2.5">
            <div className="text-[0.7rem] text-[var(--texto-tenue)]">{k.l}</div>
            <div className="mt-1 font-mono text-[0.95rem] font-medium tabular-nums">
              <Contador
                hasta={k.v}
                prefijo={k.p ?? ""}
                sufijo={k.s ?? ""}
                decimales={k.d ?? 0}
              />
            </div>
          </div>
        ))}
      </div>

      <svg
        viewBox="0 0 320 90"
        className="mt-4 w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--acento)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--acento)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 72 L46 58 L92 64 L138 40 L184 48 L230 24 L276 30 L320 12 L320 90 L0 90 Z"
          fill="url(#area)"
        />
        <path
          d="M0 72 L46 58 L92 64 L138 40 L184 48 L230 24 L276 30 L320 12"
          fill="none"
          stroke="var(--acento)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={
            reduce
              ? undefined
              : {
                  strokeDasharray: 640,
                  strokeDashoffset: 640,
                  animation: "trazo 1.6s ease-out .3s forwards",
                }
          }
        />
      </svg>

      <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-[var(--acento-suave)] p-3">
        <Sparkles
          className="mt-0.5 size-4 shrink-0 text-[var(--acento-fuerte)]"
          strokeWidth={1.75}
        />
        <p className="text-[0.8rem] leading-snug text-[var(--texto)]">
          Las tardes de martes venden un <b>40&nbsp;% menos</b>. Una promo de
          16&nbsp;a&nbsp;19&nbsp;h podria recuperar ~<b>$300</b> al mes.
        </p>
      </div>
    </div>
  );
}

/* ---- pagina ----------------------------------------------------------- */

export function Inicio() {
  const { usuario } = useSesion();

  return (
    <div className="relative overflow-hidden">
      <div className="malla" aria-hidden="true" />

      {/* barra publica */}
      <header className="relative z-10 mx-auto flex h-16 max-w-[1120px] items-center px-6">
        <span className="marca">
          <span className="marca-glifo" aria-hidden="true" />
          IVIASENSE
        </span>
        <div className="ml-auto flex items-center gap-2">
          {usuario ? (
            <Link to="/negocios" className="boton boton-primario">
              Ir a mis negocios
            </Link>
          ) : (
            <>
              <Link to="/acceso" className="boton boton-fantasma">
                Iniciar sesion
              </Link>
              <Link to="/acceso/registro" className="boton boton-primario">
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </header>

      {/* hero */}
      <section className="relative z-10 mx-auto grid max-w-[1120px] items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <span className="kicker">
            <Sparkles className="size-4" strokeWidth={2} />
            Analitica con asistente de IA
          </span>
          <h1 className="mt-4 text-[clamp(2.2rem,5.2vw,3.4rem)] leading-[1.05]">
            Tus datos, convertidos en{" "}
            <span className="texto-degradado">decisiones</span>.
          </h1>
          <p className="mt-4 max-w-[42ch] text-[1.05rem] text-[var(--texto-tenue)]">
            Sube el Excel de tu negocio y IVIASENSE te muestra, en lenguaje
            claro, donde ganas, donde pierdes y que conviene cambiar esta semana.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Link to="/acceso/registro" className="boton boton-primario">
              Empezar gratis
              <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
            <Link to="/acceso" className="boton boton-secundario">
              Ya tengo cuenta
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[0.82rem] text-[var(--texto-tenue)]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="size-3.5 text-[var(--acento)]" strokeWidth={2} />
              Cada negocio, solo para su dueno
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet
                className="size-3.5 text-[var(--acento)]"
                strokeWidth={2}
              />
              Excel y CSV, sin instalar nada
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
          className="flex justify-center lg:justify-end"
        >
          <MaquetaPanel />
        </motion.div>
      </section>

      {/* como funciona */}
      <section className="relative z-10 border-t border-[var(--borde)] bg-[var(--superficie)]">
        <div className="mx-auto max-w-[1120px] px-6 py-16">
          <Seccion>
            <span className="kicker">Como funciona</span>
            <h2 className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]">
              De la hoja de calculo a la accion, en tres pasos
            </h2>
          </Seccion>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {[
              {
                icono: FileSpreadsheet,
                paso: "01",
                titulo: "Sube tus ventas",
                texto:
                  "Arrastra tu archivo de Excel o CSV. IVIASENSE detecta las columnas y limpia los datos por ti.",
              },
              {
                icono: Sparkles,
                paso: "02",
                titulo: "El asistente analiza",
                texto:
                  "Cruza precios, costos, fechas y productos para encontrar lo que de verdad mueve tu resultado.",
              },
              {
                icono: TrendingUp,
                paso: "03",
                titulo: "Ves que hacer",
                texto:
                  "Un resumen claro con las dos o tres decisiones que mas te conviene tomar ahora.",
              },
            ].map((p, i) => (
              <Seccion key={p.paso} retraso={i * 0.08} className="tarjeta h-full p-5">
                <div className="flex items-center justify-between">
                  <span className="insignia">
                    <p.icono className="size-5" strokeWidth={1.75} />
                  </span>
                  <span className="font-mono text-sm text-[var(--texto-debil)]">
                    {p.paso}
                  </span>
                </div>
                <h3 className="mt-4 text-[1.05rem]">{p.titulo}</h3>
                <p className="mt-1.5 text-[0.9rem] text-[var(--texto-tenue)]">
                  {p.texto}
                </p>
              </Seccion>
            ))}
          </div>
        </div>
      </section>

      {/* asistente — banda oscura verdinegra */}
      <section
        className="relative z-10 border-y border-[var(--oscuro-borde)]"
        style={{ background: "var(--oscuro)", color: "var(--oscuro-texto)" }}
      >
        <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-6 py-16 lg:grid-cols-2">
          <Seccion>
            <span
              className="kicker"
              style={{ color: "var(--oscuro-acento)" }}
            >
              <MessageSquareText className="size-4" strokeWidth={2} />
              El asistente
            </span>
            <h2
              className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]"
              style={{ color: "var(--oscuro-texto)" }}
            >
              Preguntale a tu negocio con tus palabras
            </h2>
            <p className="mt-4" style={{ color: "var(--oscuro-tenue)" }}>
              No hace falta saber de graficos ni de formulas. Escribes una
              pregunta normal y recibes una respuesta corta, con el numero y con
              la recomendacion.
            </p>
            <ul className="mt-5 space-y-2.5 text-[0.92rem]">
              {[
                "Explica el porque, no solo el cuanto",
                "Propone un cambio concreto y su efecto estimado",
                "Solo ve los datos de tu negocio",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 size-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--oscuro-acento)" }}
                  />
                  {t}
                </li>
              ))}
            </ul>
          </Seccion>

          <Seccion>
            <div
              className="space-y-3 rounded-xl border p-5"
              style={{
                background: "var(--oscuro-2)",
                borderColor: "var(--oscuro-borde)",
              }}
            >
              <div
                className="ml-auto max-w-[80%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[0.88rem]"
                style={{ background: "var(--oscuro-acento)", color: "#06322c" }}
              >
                ¿Que producto me deja menos ganancia?
              </div>
              <div
                className="max-w-[88%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[0.88rem]"
                style={{ background: "#0c1a17", color: "var(--oscuro-texto)" }}
              >
                El <b>combo desayuno</b>. Se vende mucho, pero tras restar
                insumos su margen es del <b>6&nbsp;%</b>. Si subes el precio un
                8&nbsp;% las ventas casi no bajan y ganarias unos{" "}
                <b>120&nbsp;$ mas al mes</b>.
              </div>
              <div className="flex items-center gap-1.5 pl-1">
                {[0, 0.2, 0.4].map((d) => (
                  <span
                    key={d}
                    className="size-1.5 animate-pulse rounded-full"
                    style={{
                      background: "var(--oscuro-tenue)",
                      animationDelay: `${d}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          </Seccion>
        </div>
      </section>

      {/* numeros que si sirven */}
      <section className="relative z-10 border-t border-[var(--borde)] bg-[var(--fondo-alt)]">
        <div className="mx-auto max-w-[1120px] px-6 py-16">
          <Seccion>
            <span className="kicker">La diferencia</span>
            <h2 className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]">
              Menos cifras de adorno, mas motivos para actuar
            </h2>
            <p className="mt-3 max-w-[52ch] text-[var(--texto-tenue)]">
              Cualquier hoja de calculo te dice cuanto vendiste. IVIASENSE te
              dice que hacer distinto manana.
            </p>
          </Seccion>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Seccion className="tarjeta p-6">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--texto-debil)]">
                Un dato sin mas
              </span>
              <p className="mt-2 text-[1.05rem] text-[var(--texto-tenue)]">
                «Este mes hiciste 1.284 ventas por 48.210&nbsp;$.»
              </p>
              <p className="mt-2 text-[0.85rem] text-[var(--texto-debil)]">
                Esta bien saberlo, pero no cambia nada.
              </p>
            </Seccion>
            <Seccion className="tarjeta border-[var(--acento)] p-6 shadow-[var(--sombra-2)]">
              <span className="kicker text-xs uppercase tracking-wide">
                Un hallazgo util
              </span>
              <p className="mt-2 text-[1.05rem]">
                «El 70&nbsp;% de tu ganancia viene de 4 productos. Dos de tus
                promociones se venden a perdida: quitarlas suma ~<b>450&nbsp;$</b>{" "}
                al mes.»
              </p>
              <p className="mt-2 text-[0.85rem] text-[var(--acento-fuerte)]">
                Esto si te dice donde poner el foco.
              </p>
            </Seccion>
          </div>
        </div>
      </section>

      {/* cta final */}
      <section className="relative z-10 mx-auto max-w-[1120px] px-6 py-20 text-center">
        <Seccion>
          <h2 className="mx-auto max-w-[24ch] text-[clamp(1.8rem,4vw,2.6rem)]">
            Empieza con el Excel que ya tienes
          </h2>
          <p className="mx-auto mt-4 max-w-[46ch] text-[var(--texto-tenue)]">
            Crea tu cuenta, sube un archivo y descubre en minutos que esta
            frenando tu negocio.
          </p>
          <div className="mt-7 flex justify-center gap-2.5">
            <Link to="/acceso/registro" className="boton boton-primario">
              Crear cuenta gratis
              <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
            <Link to="/acceso" className="boton boton-secundario">
              Iniciar sesion
            </Link>
          </div>
        </Seccion>
      </section>

      <footer
        className="relative z-10"
        style={{ background: "var(--oscuro)", color: "var(--oscuro-tenue)" }}
      >
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-2 px-6 py-7 text-[0.82rem]">
          <span
            className="flex items-center gap-2 font-semibold"
            style={{ color: "var(--oscuro-texto)" }}
          >
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </span>
          <span>Plataforma de analisis para negocios pequenos · 2026</span>
        </div>
      </footer>
    </div>
  );
}
