import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  Bot,
  ChartNoAxesColumn,
  Database,
  ShieldCheck,
} from "lucide-react";
import type { RespuestaEstado, ResumenDatos } from "@iviasense/tipos";
import { pedir } from "../utilidades/cliente-api";
import { useSesion } from "../contexto/SesionContexto";

type EstadoConexion = "comprobando" | "conectado" | "sin-conexion";

const surgir = {
  hidden: { opacity: 0, y: 12 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay: 0.05 + i * 0.07, ease: "easeOut" },
  }),
};

export function Inicio() {
  const { usuario } = useSesion();
  const [conexion, setConexion] = useState<EstadoConexion>("comprobando");
  const [baseDeDatos, setBaseDeDatos] = useState<string>("comprobando");
  const [resumen, setResumen] = useState<ResumenDatos | null>(null);

  useEffect(() => {
    pedir<RespuestaEstado>("/estado")
      .then((r) => {
        setConexion("conectado");
        setBaseDeDatos(r.baseDeDatos ?? "desconocida");
      })
      .catch(() => {
        setConexion("sin-conexion");
        setBaseDeDatos("sin conexion");
      });

    pedir<ResumenDatos>("/estado/resumen")
      .then(setResumen)
      .catch(() => setResumen(null));
  }, []);

  const rasgos = [
    {
      icono: ChartNoAxesColumn,
      titulo: "Panel de indicadores",
      texto: "Ingresos, margenes y productos en lectura directa, sin tecnicismos.",
    },
    {
      icono: Bot,
      titulo: "Asistente de analisis",
      texto: "Pregunta en lenguaje natural; obten respuestas, escenarios y acciones.",
    },
    {
      icono: ShieldCheck,
      titulo: "Datos aislados",
      texto: "Cada negocio pertenece a su dueno. Nadie mas accede a su informacion.",
    },
  ];

  return (
    <main className="trama relative flex min-h-screen flex-col items-center justify-center px-6 py-20">
      <div className="w-full max-w-[46rem]">
        <motion.div variants={surgir} initial="hidden" animate="show" custom={0}>
          <span className="chip">
            <Activity className="size-3.5 text-[var(--acento)]" strokeWidth={2} />
            Mes 1 · base tecnica
          </span>
        </motion.div>

        <motion.h1
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={1}
          className="mt-5 text-[clamp(2.6rem,8vw,4rem)] font-bold leading-[0.98] tracking-[-0.03em]"
        >
          IVIASENSE
        </motion.h1>
        <motion.div
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={1}
          className="mt-4 h-0.5 w-12 bg-[var(--acento)]"
        />

        <motion.p
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={2}
          className="mt-5 max-w-[42ch] text-[1.05rem] leading-relaxed text-[var(--texto-tenue)]"
        >
          Plataforma de analisis para negocios pequenos. Sube tus datos y obten un
          panel claro, con un asistente que interpreta, predice escenarios y
          sugiere acciones.
        </motion.p>

        <motion.div
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={3}
          className="mt-7 flex flex-wrap gap-2.5"
        >
          {usuario ? (
            <Link to="/negocios" className="boton boton-primario">
              Ir a mis negocios
            </Link>
          ) : (
            <>
              <Link to="/acceso/registro" className="boton boton-primario">
                Crear cuenta
              </Link>
              <Link to="/acceso" className="boton boton-secundario">
                Iniciar sesion
              </Link>
            </>
          )}
        </motion.div>

        <motion.section
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={4}
          className="mt-14 grid gap-px overflow-hidden rounded-lg border border-[var(--borde)] bg-[var(--borde)] sm:grid-cols-3"
        >
          {rasgos.map((r) => (
            <article key={r.titulo} className="bg-[var(--superficie)] p-5">
              <r.icono
                className="size-[1.15rem] text-[var(--acento)]"
                strokeWidth={1.75}
              />
              <h3 className="mt-3 text-[0.9rem] font-semibold">{r.titulo}</h3>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-[var(--texto-tenue)]">
                {r.texto}
              </p>
            </article>
          ))}
        </motion.section>

        <motion.section
          variants={surgir}
          initial="hidden"
          animate="show"
          custom={5}
          className="tarjeta mt-4 p-5"
        >
          <div className="eyebrow flex items-center gap-2">
            <Database className="size-3.5" strokeWidth={1.75} />
            Estado del sistema
          </div>
          <div className="readout mt-3">
            <div className="readout-fila">
              <span>Servidor</span>
              <span>
                <i
                  className={`punto ${
                    conexion === "conectado"
                      ? "ok"
                      : conexion === "sin-conexion"
                        ? "mal"
                        : "esperando"
                  }`}
                />
                {conexion === "comprobando" && "comprobando"}
                {conexion === "conectado" && "conectado"}
                {conexion === "sin-conexion" && "sin conexion — inicia el servidor"}
              </span>
            </div>
            <div className="readout-fila">
              <span>Base de datos</span>
              <span>
                <i
                  className={`punto ${
                    baseDeDatos === "conectada"
                      ? "ok"
                      : baseDeDatos === "comprobando"
                        ? "esperando"
                        : "mal"
                  }`}
                />
                {baseDeDatos}
              </span>
            </div>
            {resumen && (
              <div className="readout-fila">
                <span>Datos demo</span>
                <span>
                  {resumen.negocios} negocio · {resumen.diasEnCalendario} dias ·{" "}
                  {resumen.ventasDeEjemplo} ventas
                </span>
              </div>
            )}
          </div>
        </motion.section>
      </div>
    </main>
  );
}
