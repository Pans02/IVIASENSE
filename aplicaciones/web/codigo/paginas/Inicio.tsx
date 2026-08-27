import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Activity, BarChart3, Bot, Database, ShieldCheck } from "lucide-react";
import type { RespuestaEstado, ResumenDatos } from "@iviasense/tipos";
import { pedir } from "../utilidades/cliente-api";
import { useSesion } from "../contexto/SesionContexto";

type EstadoConexion = "comprobando" | "conectado" | "sin-conexion";

export function Inicio() {
  const { usuario } = useSesion();
  const [conexion, setConexion] = useState<EstadoConexion>("comprobando");
  const [baseDeDatos, setBaseDeDatos] = useState<string>("comprobando...");
  const [resumen, setResumen] = useState<ResumenDatos | null>(null);

  useEffect(() => {
    pedir<RespuestaEstado>("/estado")
      .then((r) => {
        setConexion("conectado");
        setBaseDeDatos(r.baseDeDatos ?? "desconocida");
      })
      .catch(() => setConexion("sin-conexion"));

    pedir<ResumenDatos>("/estado/resumen")
      .then(setResumen)
      .catch(() => setResumen(null));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-10 px-6 py-16">
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--borde)] bg-[var(--superficie)] px-3 py-1 text-sm">
          <Activity className="size-4 text-marca-500" />
          Base tecnica en construccion — Mes 1
        </span>
        <h1 className="bg-gradient-to-r from-marca-500 to-acento-500 bg-clip-text text-5xl font-bold text-transparent">
          IVIASENSE
        </h1>
        <p className="max-w-2xl text-lg opacity-80">
          Sube los datos de tu negocio y obten un panel claro, con un asistente
          que responde en lenguaje sencillo, predice escenarios y sugiere
          acciones.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          {usuario ? (
            <Link
              to="/negocios"
              className="rounded-lg bg-marca-500 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-600"
            >
              Ir a mis negocios
            </Link>
          ) : (
            <>
              <Link
                to="/acceso"
                className="rounded-lg bg-marca-500 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-600"
              >
                Iniciar sesion
              </Link>
              <Link
                to="/acceso/registro"
                className="rounded-lg border border-[var(--borde)] px-4 py-2 text-sm font-semibold hover:bg-[var(--superficie)]"
              >
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </motion.header>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icono: BarChart3, titulo: "Panel claro", texto: "Ganancias, perdidas y productos, sin tecnicismos." },
          { icono: Bot, titulo: "Asistente IA", texto: "Pregunta con tus palabras y recibe respuestas utiles." },
          { icono: ShieldCheck, titulo: "Datos aislados", texto: "Cada negocio ve solo su propia informacion." },
        ].map((t, i) => (
          <motion.article
            key={t.titulo}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.1 }}
            className="rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5 shadow-sm"
          >
            <t.icono className="size-6 text-marca-500" />
            <h3 className="mt-3 font-semibold">{t.titulo}</h3>
            <p className="mt-1 text-sm opacity-70">{t.texto}</p>
          </motion.article>
        ))}
      </section>

      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5 text-sm"
      >
        <div className="flex items-center gap-2 font-semibold">
          <Database className="size-4 text-marca-500" />
          Estado del sistema
        </div>
        <ul className="mt-3 space-y-1 opacity-80">
          <li>
            Servidor:{" "}
            <strong>
              {conexion === "comprobando" && "comprobando..."}
              {conexion === "conectado" && "conectado"}
              {conexion === "sin-conexion" && "sin conexion (inicia el servidor)"}
            </strong>
          </li>
          <li>
            Base de datos: <strong>{baseDeDatos}</strong>
          </li>
          {resumen && (
            <li>
              Datos de ejemplo: <strong>{resumen.negocios}</strong> negocio(s),{" "}
              <strong>{resumen.diasEnCalendario}</strong> dias de calendario,{" "}
              <strong>{resumen.ventasDeEjemplo}</strong> ventas.
            </li>
          )}
        </ul>
      </motion.section>
    </main>
  );
}
