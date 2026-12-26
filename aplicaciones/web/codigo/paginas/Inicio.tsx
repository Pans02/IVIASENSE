import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Lock,
  MessageSquareText,
  Package,
  Percent,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";
import { useT } from "../i18n/contexto";
import { SelectorIdioma } from "../componentes/SelectorIdioma";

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
  const t = useT();
  const kpis = [
    { l: t.inicio.maquetaIngresos, v: 48210, p: "$" },
    { l: t.inicio.maquetaMargen, v: 31.4, s: "%", d: 1 },
    { l: t.inicio.maquetaUnidades, v: 1284 },
  ];
  return (
    <div className="flota tarjeta w-full max-w-[26rem] p-5 shadow-[var(--sombra-3)]">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{t.inicio.maquetaResumenDe}</span>
        <span className="chip chip-acento">{t.inicio.maquetaMarzo}</span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {kpis.map((k) => (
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
          {t.inicio.maquetaHallazgo} <b>{t.inicio.maquetaHallazgo2}</b>
          {t.inicio.maquetaHallazgo3}
          <b>{t.inicio.maquetaHallazgo4}</b> {t.inicio.maquetaHallazgo5}
        </p>
      </div>
    </div>
  );
}

/* ---- carrusel de hallazgos de ejemplo ----------------------------------- */

const ICONOS_DIAPOSITIVA = [Package, TrendingDown, Percent, Users];
const BARRAS_DIAPOSITIVA = [
  { barras: [0.92, 0.38, 0.58, 0.44], destacada: 0 },
  { barras: [0.68, 0.74, 0.3, 0.66, 0.8, 0.52, 0.56], destacada: 2 },
  { barras: [0.5, 0.22, 0.6, 0.2, 0.7], destacada: 1 },
  { barras: [0.3, 0.42, 0.55, 0.7, 0.9], destacada: undefined },
];

const DURACION_AUTO_MS = 5200;

function DiapositivaGrafico({ barras, destacada }: { barras: number[]; destacada?: number }) {
  return (
    <div className="flex h-24 w-full items-end gap-1.5" aria-hidden="true">
      {barras.map((v, i) => (
        <motion.span
          key={i}
          className="flex-1 rounded-t-md"
          style={{
            background: i === destacada ? "var(--dorado)" : "var(--acento)",
            opacity: i === destacada ? 0.95 : 0.55,
          }}
          initial={{ height: 0 }}
          animate={{ height: `${Math.max(v, 0.08) * 100}%` }}
          transition={{ duration: reduce ? 0 : 0.55, ease: "easeOut", delay: reduce ? 0 : i * 0.05 }}
        />
      ))}
    </div>
  );
}

function CarruselHallazgos() {
  const t = useT();
  const [indice, setIndice] = useState(0);
  const [direccion, setDireccion] = useState(1);
  const [pausado, setPausado] = useState(false);

  const diapositivas = t.inicio.diapositivas.map((d, i) => ({
    ...d,
    icono: ICONOS_DIAPOSITIVA[i]!,
    ...BARRAS_DIAPOSITIVA[i]!,
  }));

  useEffect(() => {
    if (pausado || reduce) return;
    const tmr = setInterval(() => {
      setDireccion(1);
      setIndice((i) => (i + 1) % diapositivas.length);
    }, DURACION_AUTO_MS);
    return () => clearInterval(tmr);
  }, [pausado, diapositivas.length]);

  function ir(i: number) {
    setDireccion(i > indice ? 1 : -1);
    setIndice((i + diapositivas.length) % diapositivas.length);
  }

  // "indice" siempre se mantiene en rango via el modulo en ir().
  const d = diapositivas[indice] ?? diapositivas[0]!;

  return (
    <div
      className="relative"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className="tarjeta relative overflow-hidden p-0">
        <AnimatePresence initial={false} custom={direccion} mode="wait">
          <motion.div
            key={indice}
            custom={direccion}
            drag={reduce ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.55}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -60) ir(indice + 1);
              else if (info.offset.x > 60) ir(indice - 1);
            }}
            initial={{ opacity: 0, x: reduce ? 0 : direccion * 46 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduce ? 0 : direccion * -46 }}
            transition={{ duration: 0.38, ease: [0.2, 0.7, 0.3, 1] }}
            className="grid cursor-grab gap-6 p-6 active:cursor-grabbing sm:grid-cols-[1fr_1.1fr] sm:p-8"
          >
            <div className="flex flex-col justify-center">
              <span className="chip chip-acento w-fit">
                <d.icono className="size-3.5" strokeWidth={2} />
                {d.chip}
              </span>
              <h3 className="mt-3 text-[1.15rem] leading-snug sm:text-[1.3rem]">
                {d.titulo}
              </h3>
              <p className="mt-2 text-[0.9rem] text-[var(--texto-tenue)]">{d.texto}</p>
            </div>
            <div className="flex items-center rounded-xl bg-[var(--superficie-2)] p-5">
              <DiapositivaGrafico barras={d.barras} destacada={d.destacada} />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label={t.inicio.hallazgoAnterior}
          onClick={() => ir(indice - 1)}
          className="flex size-8 items-center justify-center rounded-full border border-[var(--borde-fuerte)] text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)] hover:text-[var(--texto)]"
        >
          <ChevronLeft className="size-4" strokeWidth={2} />
        </button>
        <div className="flex items-center gap-2">
          {diapositivas.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={t.inicio.irAlHallazgo(i + 1)}
              aria-current={i === indice}
              onClick={() => ir(i)}
              className="-m-1 p-2.5"
            >
              {/* el punto es chico, pero el área para tocarlo no */}
              <span
                className="block rounded-full transition-all"
                style={{
                  width: i === indice ? "1.4rem" : "0.5rem",
                  height: "0.5rem",
                  background: i === indice ? "var(--acento)" : "var(--borde-fuerte)",
                }}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={t.inicio.siguienteHallazgo}
          onClick={() => ir(indice + 1)}
          className="flex size-8 items-center justify-center rounded-full border border-[var(--borde-fuerte)] text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)] hover:text-[var(--texto)]"
        >
          <ChevronRight className="size-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

/* ---- pagina ----------------------------------------------------------- */

const ICONOS_PASO = [FileSpreadsheet, Sparkles, TrendingUp];

export function Inicio() {
  const { usuario } = useSesion();
  const t = useT();

  return (
    <div className="relative overflow-hidden">
      <div className="malla" aria-hidden="true" />

      {/* barra publica */}
      <header className="relative z-10 mx-auto flex h-16 max-w-[1120px] items-center gap-2 px-4 sm:px-6">
        <span className="marca shrink-0">
          <span className="marca-glifo" aria-hidden="true" />
          <span className="hidden sm:inline">IVIASENSE</span>
        </span>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SelectorIdioma />
          {usuario ? (
            <Link to="/negocios" className="boton boton-primario">
              {t.inicio.irAMisNegocios}
            </Link>
          ) : (
            <>
              <Link to="/acceso" className="boton boton-fantasma whitespace-nowrap max-sm:px-2.5">
                {t.inicio.iniciarSesion}
              </Link>
              <Link to="/acceso/registro" className="boton boton-primario whitespace-nowrap max-sm:px-3">
                {t.inicio.crearCuenta}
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
          {/* nombre-iviasense.png: el logo completo (emblema + nombre), para
              la primera vista de la pagina - logo-iviasense.png (solo el
              emblema, chico) se reserva para el menu y otros usos chicos. */}
          <img
            src="/nombre-iviasense.png"
            alt="IVIASENSE"
            className="mb-6 h-16 w-auto rounded-xl shadow-[var(--sombra-1)] sm:h-20"
          />
          <span className="kicker">
            <Sparkles className="size-4" strokeWidth={2} />
            {t.inicio.kicker}
          </span>
          <h1 className="mt-4 text-[clamp(2.2rem,5.2vw,3.4rem)] leading-[1.05]">
            {t.inicio.heroTitulo1}{" "}
            <span className="texto-degradado">{t.inicio.heroTitulo2}</span>.
          </h1>
          <p className="mt-4 max-w-[42ch] text-[1.05rem] text-[var(--texto-tenue)]">
            {t.inicio.heroTexto}
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Link to="/acceso/registro" className="boton boton-primario">
              {t.inicio.empezarGratis}
              <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
            <Link to="/acceso" className="boton boton-secundario">
              {t.inicio.yaTengoCuenta}
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[0.82rem] text-[var(--texto-tenue)]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="size-3.5 text-[var(--acento)]" strokeWidth={2} />
              {t.inicio.cadaNegocioSoloDueno}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet
                className="size-3.5 text-[var(--acento)]"
                strokeWidth={2}
              />
              {t.inicio.excelYCsv}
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
            <span className="kicker">{t.inicio.comoFunciona}</span>
            <h2 className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]">
              {t.inicio.comoFuncionaTitulo}
            </h2>
          </Seccion>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {t.inicio.pasos.map((p, i) => {
              const Icono = ICONOS_PASO[i]!;
              return (
                <Seccion key={p.paso} retraso={i * 0.08} className="tarjeta h-full p-5">
                  <div className="flex items-center justify-between">
                    <span className="insignia">
                      <Icono className="size-5" strokeWidth={1.75} />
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
              );
            })}
          </div>
        </div>
      </section>

      {/* hallazgos de ejemplo — carrusel */}
      <section className="relative z-10 border-t border-[var(--borde)]">
        <div className="mx-auto max-w-[1120px] px-6 py-16">
          <Seccion className="mx-auto max-w-[42rem] text-center">
            <span className="kicker mx-auto">{t.inicio.hallazgosReales}</span>
            <h2 className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]">
              {t.inicio.hallazgosTitulo}
            </h2>
            <p className="mt-3 text-[var(--texto-tenue)]">{t.inicio.hallazgosTexto}</p>
          </Seccion>
          <div className="mx-auto mt-10 max-w-[46rem]">
            <CarruselHallazgos />
          </div>
        </div>
      </section>

      {/* asistente — banda con el verde del chat real, para que la maqueta
          se sienta coherente con el Chat IVIA de verdad */}
      <section
        className="relative z-10 border-y border-[var(--chat-borde)]"
        style={{ background: "var(--chat-fondo)", color: "var(--chat-texto)" }}
      >
        <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-6 py-16 lg:grid-cols-2">
          <Seccion>
            <span
              className="kicker"
              style={{ color: "var(--chat-acento)" }}
            >
              <MessageSquareText className="size-4" strokeWidth={2} />
              {t.inicio.elAsistente}
            </span>
            <h2
              className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]"
              style={{ color: "var(--chat-texto)" }}
            >
              {t.inicio.asistenteTitulo}
            </h2>
            <p className="mt-4" style={{ color: "var(--chat-tenue)" }}>
              {t.inicio.asistenteTexto}
            </p>
            <ul className="mt-5 space-y-2.5 text-[0.92rem]">
              {t.inicio.asistenteLista.map((texto) => (
                <li key={texto} className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 size-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--chat-acento)" }}
                  />
                  {texto}
                </li>
              ))}
            </ul>
          </Seccion>

          <Seccion>
            <div
              className="space-y-3 rounded-xl border p-5"
              style={{
                background: "var(--chat-fondo-2)",
                borderColor: "var(--chat-borde)",
              }}
            >
              <div
                className="ml-auto max-w-[80%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[0.88rem]"
                style={{ background: "var(--acento-vivo)", color: "var(--acento-vivo-texto)" }}
              >
                {t.inicio.chatPregunta}
              </div>
              <div className="flex max-w-[88%] items-end gap-2">
                <img src="/chat-iviasense.png" alt="" className="size-6 shrink-0 rounded-full" />
                <div
                  className="rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[0.88rem]"
                  style={{ background: "var(--chat-fondo)", color: "var(--chat-texto)" }}
                >
                  {t.inicio.chatRespuesta1} <b>{t.inicio.chatRespuestaComboDesayuno}</b>
                  {t.inicio.chatRespuesta2} <b>{t.inicio.chatRespuesta3}</b>
                  {t.inicio.chatRespuesta4} <b>{t.inicio.chatRespuesta5}</b>
                  {t.inicio.chatRespuesta6}
                </div>
              </div>
              <div className="flex items-center gap-1.5 pl-1">
                {[0, 0.2, 0.4].map((d) => (
                  <span
                    key={d}
                    className="size-1.5 animate-pulse rounded-full"
                    style={{
                      background: "var(--chat-tenue)",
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
            <span className="kicker">{t.inicio.laDiferencia}</span>
            <h2 className="mt-3 text-[clamp(1.6rem,3.5vw,2.1rem)]">
              {t.inicio.diferenciaTitulo}
            </h2>
            <p className="mt-3 max-w-[52ch] text-[var(--texto-tenue)]">
              {t.inicio.diferenciaTexto}
            </p>
          </Seccion>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Seccion className="tarjeta p-6">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--texto-debil)]">
                {t.inicio.unDatoSinMas}
              </span>
              <p className="mt-2 text-[1.05rem] text-[var(--texto-tenue)]">
                {t.inicio.citaDatoSinMas}
              </p>
              <p className="mt-2 text-[0.85rem] text-[var(--texto-debil)]">
                {t.inicio.datoSinMasTexto}
              </p>
            </Seccion>
            <Seccion className="tarjeta border-[var(--acento)] p-6 shadow-[var(--sombra-2)]">
              <span className="kicker text-xs uppercase tracking-wide">
                {t.inicio.unHallazgoUtil}
              </span>
              <p className="mt-2 text-[1.05rem]">{t.inicio.citaHallazgoUtil}</p>
              <p className="mt-2 text-[0.85rem] text-[var(--acento-fuerte)]">
                {t.inicio.hallazgoUtilTexto}
              </p>
            </Seccion>
          </div>
        </div>
      </section>

      {/* cta final */}
      <section className="relative z-10 mx-auto max-w-[1120px] px-6 py-20 text-center">
        <Seccion>
          <h2 className="mx-auto max-w-[24ch] text-[clamp(1.8rem,4vw,2.6rem)]">
            {t.inicio.ctaTitulo}
          </h2>
          <p className="mx-auto mt-4 max-w-[46ch] text-[var(--texto-tenue)]">
            {t.inicio.ctaTexto}
          </p>
          <div className="mt-7 flex justify-center gap-2.5">
            <Link to="/acceso/registro" className="boton boton-primario">
              {t.inicio.crearCuentaGratis}
              <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
            <Link to="/acceso" className="boton boton-secundario">
              {t.inicio.iniciarSesion}
            </Link>
          </div>
        </Seccion>
      </section>

      <footer
        className="relative z-10"
        style={{ background: "var(--nav-fondo)", color: "var(--nav-tenue)" }}
      >
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-2 px-6 py-7 text-[0.82rem]">
          <span
            className="flex items-center gap-2 font-semibold"
            style={{ color: "var(--nav-texto)" }}
          >
            <img src="/logo-iviasense.png" alt="" className="size-6 rounded-md" />
            IVIASENSE
          </span>
          <span>{t.inicio.footerTexto}</span>
        </div>
      </footer>
    </div>
  );
}
